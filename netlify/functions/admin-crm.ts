import type { Config, Context } from '@netlify/functions';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import { toCustomerDTO, requirePermission, requireStaff, writeAuditEvent } from './lib/session';
import { promotionSchema } from './lib/validation';

const loyaltyAdjustSchema = z.object({
  pointsDelta: z.number().int().min(-100000).max(100000),
  description: z.string().trim().min(2).max(200),
});

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'admin-crm');
    const method = req.method.toUpperCase();
    const db = getDb();

    // ---- CUSTOMERS ----
    if (subpath === '/customers' && method === 'GET') {
      await requirePermission(req, 'canManageCustomers');
      const url = new URL(req.url);
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();

      const rows = await db
        .select()
        .from(schema.customers)
        .orderBy(desc(schema.customers.createdAt))
        .limit(300);

      const orders = await db
        .select({
          customerId: schema.orders.customerId,
          totalPaise: schema.orders.totalPaise,
          status: schema.orders.status,
          isSample: schema.orders.isSample,
        })
        .from(schema.orders);

      const orderStats = new Map<string, { count: number; totalPaise: number }>();
      for (const o of orders) {
        if (!o.customerId || o.status === 'Cancelled') continue;
        const curr = orderStats.get(o.customerId) ?? { count: 0, totalPaise: 0 };
        curr.count += 1;
        curr.totalPaise += o.totalPaise;
        orderStats.set(o.customerId, curr);
      }

      const filtered = rows
        .filter((c) => {
          if (!q) return true;
          return [c.name, c.phone ?? '', c.email ?? ''].join(' ').toLowerCase().includes(q);
        })
        .map((c) => ({
          ...toCustomerDTO(c, true),
          orderCount: orderStats.get(c.id)?.count ?? 0,
          lifetimeSpentPaise: orderStats.get(c.id)?.totalPaise ?? 0,
        }));

      return jsonResponse({ customers: filtered });
    }

    if (subpath.startsWith('/customers/') && subpath.endsWith('/loyalty') && method === 'POST') {
      const staff = await requirePermission(req, 'canManageCustomers');
      const customerId = subpath.split('/')[2];
      const body = loyaltyAdjustSchema.parse(await readJson(req));

      const [customer] = await db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.id, customerId))
        .limit(1);
      if (!customer) throw new HttpError(404, 'Customer not found.');

      const newBalance = Math.max(0, customer.loyaltyPointsBalance + body.pointsDelta);
      await db
        .update(schema.customers)
        .set({ loyaltyPointsBalance: newBalance, updatedAt: new Date() })
        .where(eq(schema.customers.id, customerId));

      const [entry] = await db
        .insert(schema.loyaltyLedger)
        .values({
          customerId,
          pointsDelta: newBalance - customer.loyaltyPointsBalance,
          balanceAfter: newBalance,
          type: 'manual_adjustment',
          description: body.description,
          staffUserId: staff.id,
          isSample: customer.isSample,
        })
        .returning();

      await writeAuditEvent({
        entityType: 'customer',
        entityId: customerId,
        action: 'loyalty_adjusted',
        summary: `Adjusted loyalty points for ${customer.name}: ${customer.loyaltyPointsBalance} → ${newBalance} (${body.description})`,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ balance: newBalance, entry });
    }

    if (subpath.startsWith('/customers/') && method === 'GET') {
      await requirePermission(req, 'canManageCustomers');
      const customerId = subpath.split('/')[2];
      const [customer] = await db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.id, customerId))
        .limit(1);
      if (!customer) throw new HttpError(404, 'Customer not found.');

      const [customerOrders, ledger] = await Promise.all([
        db
          .select()
          .from(schema.orders)
          .where(eq(schema.orders.customerId, customerId))
          .orderBy(desc(schema.orders.orderDate)),
        db
          .select()
          .from(schema.loyaltyLedger)
          .where(eq(schema.loyaltyLedger.customerId, customerId))
          .orderBy(desc(schema.loyaltyLedger.createdAt)),
      ]);

      return jsonResponse({
        customer: toCustomerDTO(customer, true),
        orders: customerOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          orderDate: o.orderDate.toISOString(),
          status: o.status,
          paymentStatus: o.paymentStatus,
          totalPaise: o.totalPaise,
          isSample: o.isSample,
        })),
        loyaltyLedger: ledger.map((l) => ({
          id: l.id,
          pointsDelta: l.pointsDelta,
          balanceAfter: l.balanceAfter,
          type: l.type,
          description: l.description,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    }

    // ---- PROMOTIONS ----
    if (subpath === '/promotions' && method === 'GET') {
      await requireStaff(req);
      const rows = await db.select().from(schema.promotions).orderBy(desc(schema.promotions.createdAt));
      return jsonResponse({
        promotions: rows.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          badgeText: p.badgeText,
          discountType: p.discountType,
          discountValue: p.discountValue,
          terms: p.terms,
          startsAt: p.startsAt ? p.startsAt.toISOString() : null,
          endsAt: p.endsAt ? p.endsAt.toISOString() : null,
          active: p.active,
          ownerConfirmed: p.ownerConfirmed,
          isSample: p.isSample,
        })),
      });
    }

    if (subpath === '/promotions' && method === 'POST') {
      const staff = await requirePermission(req, 'canManageSettings');
      const body = promotionSchema.parse(await readJson(req));
      const [created] = await db
        .insert(schema.promotions)
        .values({
          title: body.title,
          description: body.description,
          badgeText: body.badgeText || null,
          discountType: body.discountType,
          discountValue: body.discountValue,
          terms: body.terms || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          active: body.active,
          ownerConfirmed: staff.role === 'owner' ? body.ownerConfirmed : false,
        })
        .returning();

      await writeAuditEvent({
        entityType: 'promotion',
        entityId: created.id,
        action: 'promotion_created',
        summary: `Created promotion: ${created.title}`,
        newValues: body,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ promotion: created }, 201);
    }

    if (subpath.startsWith('/promotions/') && method === 'PUT') {
      const staff = await requirePermission(req, 'canManageSettings');
      const promoId = subpath.split('/')[2];
      const body = promotionSchema.parse(await readJson(req));
      const [updated] = await db
        .update(schema.promotions)
        .set({
          title: body.title,
          description: body.description,
          badgeText: body.badgeText || null,
          discountType: body.discountType,
          discountValue: body.discountValue,
          terms: body.terms || null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          active: body.active,
          ownerConfirmed: staff.role === 'owner' ? body.ownerConfirmed : false,
          updatedAt: new Date(),
        })
        .where(eq(schema.promotions.id, promoId))
        .returning();
      if (!updated) throw new HttpError(404, 'Promotion not found.');
      return jsonResponse({ promotion: updated });
    }

    if (subpath.startsWith('/promotions/') && method === 'DELETE') {
      const staff = await requirePermission(req, 'canManageSettings');
      const promoId = subpath.split('/')[2];
      await db.delete(schema.promotions).where(eq(schema.promotions.id, promoId));
      await writeAuditEvent({
        entityType: 'promotion',
        entityId: promoId,
        action: 'promotion_deleted',
        summary: `Deleted promotion ${promoId}`,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });
      return jsonResponse({ ok: true });
    }

    // ---- ENQUIRIES ----
    if (subpath === '/enquiries' && method === 'GET') {
      await requireStaff(req);
      const rows = await db.select().from(schema.enquiries).orderBy(desc(schema.enquiries.createdAt)).limit(200);
      return jsonResponse({
        enquiries: rows.map((e) => ({
          id: e.id,
          name: e.name,
          phone: e.phone,
          email: e.email,
          topic: e.topic,
          productId: e.productId,
          message: e.message,
          promoOptIn: e.promoOptIn,
          status: e.status,
          staffNotes: e.staffNotes,
          isSample: e.isSample,
          createdAt: e.createdAt.toISOString(),
        })),
      });
    }

    if (subpath.startsWith('/enquiries/') && method === 'PATCH') {
      const staff = await requireStaff(req);
      const enquiryId = subpath.split('/')[2];
      const body = (await readJson(req)) as { status?: string; staffNotes?: string };
      const [updated] = await db
        .update(schema.enquiries)
        .set({
          status: body.status ?? undefined,
          staffNotes: body.staffNotes !== undefined ? body.staffNotes : undefined,
          updatedAt: new Date(),
        })
        .where(eq(schema.enquiries.id, enquiryId))
        .returning();
      if (!updated) throw new HttpError(404, 'Enquiry not found.');

      await writeAuditEvent({
        entityType: 'enquiry',
        entityId: enquiryId,
        action: 'enquiry_updated',
        summary: `Updated enquiry from ${updated.name} → ${updated.status}`,
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ enquiry: updated });
    }

    throw new HttpError(404, 'CRM endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-crm', '/api/admin-crm/*'],
};
