import type { Config, Context } from '@netlify/functions';
import { desc, eq } from 'drizzle-orm';
import { calculateOrderTotals, fillTemplate, buildWhatsappUrl, formatINRStrict, formatDateIN } from '../../shared/utils';
import { generateLookupCode, hashToken } from './lib/auth';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import {
  createInvoiceVersionSnapshot,
  loadOrderDetails,
  nextOrderNumber,
  recomputeOrderPaymentTotals,
} from './lib/orders';
import { requirePermission, requireStaff, writeAuditEvent } from './lib/session';
import { ensureStoreSettings, isWhatsappApiConfigured } from './lib/settings';
import {
  adminOrderCreateSchema,
  adminOrderUpdateSchema,
  deliveryUpdateSchema,
  recordPaymentSchema,
} from './lib/validation';

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'admin-orders');
    const method = req.method.toUpperCase();
    const url = new URL(req.url);
    const db = getDb();

    // List/search orders
    if ((subpath === '/' || subpath === '') && method === 'GET') {
      await requireStaff(req);
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const status = (url.searchParams.get('status') ?? '').trim();
      const source = (url.searchParams.get('source') ?? '').trim();
      const paymentStatus = (url.searchParams.get('paymentStatus') ?? '').trim();

      const rows = await db
        .select()
        .from(schema.orders)
        .orderBy(desc(schema.orders.orderDate))
        .limit(250);

      const detailed = await loadOrderDetails(rows, { includeInternal: true, includeInvoices: false });

      const filtered = detailed.filter((o) => {
        if (status && o.status !== status) return false;
        if (source && o.source !== source) return false;
        if (paymentStatus && o.paymentStatus !== paymentStatus) return false;
        if (q) {
          const hay = [
            o.orderNumber,
            o.customerName,
            o.customerPhone,
            o.customerEmail ?? '',
            o.currentInvoiceNumber ?? '',
            ...o.items.map((i) => `${i.productName} ${i.sku}`),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      return jsonResponse({ orders: filtered });
    }

    // Create in-store / phone / manual order
    if ((subpath === '/' || subpath === '') && method === 'POST') {
      const staff = await requirePermission(req, 'canEditOrders');
      const body = adminOrderCreateSchema.parse(await readJson(req));
      const settings = await ensureStoreSettings();

      const orderDate = body.orderDate ? new Date(body.orderDate) : new Date();
      if (Number.isNaN(orderDate.getTime())) throw new HttpError(400, 'Invalid order date.');

      const billingDate = body.billingDate ? new Date(body.billingDate) : null;
      if (billingDate && Number.isNaN(billingDate.getTime())) throw new HttpError(400, 'Invalid billing date.');

      const totals = calculateOrderTotals({
        items: body.items,
        discountPaise: body.discountPaise,
        deliveryFeePaise: body.deliveryFeePaise,
        loyaltyDiscountPaise: body.loyaltyDiscountPaise,
        taxEnabled: settings.taxEnabled,
        taxRateBps: settings.taxRateBps,
        taxInclusive: settings.taxInclusive,
      });

      // Ensure customer link
      let customerId = body.customerId ?? null;
      if (!customerId) {
        const [newCust] = await db
          .insert(schema.customers)
          .values({
            name: body.customerName,
            phone: body.customerPhone,
            email: body.customerEmail ? body.customerEmail.toLowerCase() : null,
            defaultAddress: body.deliveryAddress ?? body.billingAddress ?? null,
          })
          .returning({ id: schema.customers.id });
        customerId = newCust.id;
      }

      const orderNumber = await nextOrderNumber();
      const lookupCode = generateLookupCode();

      const [orderRow] = await db
        .insert(schema.orders)
        .values({
          orderNumber,
          lookupTokenHash: hashToken(lookupCode),
          source: body.source,
          customerId,
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerEmail: body.customerEmail ? body.customerEmail.toLowerCase() : null,
          billingAddress: body.billingAddress ?? null,
          deliveryAddress: body.deliveryAddress ?? null,
          fulfilmentType: body.fulfilmentType,
          deliveryZoneName: body.deliveryZoneName || null,
          deliveryInstructions: body.deliveryInstructions || null,
          orderDate,
          billingDate,
          status: body.status,
          shopConfirmed: body.shopConfirmed,
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          deliveryFeePaise: totals.deliveryFeePaise,
          taxLabel: settings.taxEnabled ? settings.taxLabel : null,
          taxRateBps: settings.taxEnabled ? settings.taxRateBps : 0,
          taxInclusive: settings.taxInclusive,
          taxPaise: totals.taxPaise,
          loyaltyPointsRedeemed: body.loyaltyPointsRedeemed,
          loyaltyDiscountPaise: totals.loyaltyDiscountPaise,
          totalPaise: totals.totalPaise,
          paidPaise: 0,
          paymentStatus: 'pending',
          paymentMethod: body.paymentMethod || null,
          customerNotes: body.customerNotes || null,
          internalStaffNotes: body.internalStaffNotes || null,
          createdByStaffId: staff.id,
          updatedByStaffId: staff.id,
        })
        .returning();

      await db.insert(schema.orderItems).values(
        body.items.map((item) => ({
          orderId: orderRow.id,
          productId: item.productId || null,
          variantId: item.variantId || null,
          sku: item.sku,
          productName: item.productName,
          variantLabel: item.variantLabel || 'Standard',
          quantity: item.quantity,
          originalUnitPricePaise: item.unitPricePaise,
          unitPricePaise: item.unitPricePaise,
          lineDiscountPaise: item.lineDiscountPaise,
          lineTotalPaise: Math.max(0, item.quantity * item.unitPricePaise - item.lineDiscountPaise),
        })),
      );

      await db.insert(schema.deliveries).values({
        orderId: orderRow.id,
        method: body.fulfilmentType,
        status: body.shopConfirmed ? 'scheduled' : 'pending_confirmation',
        zoneName: body.deliveryZoneName || null,
        address: body.deliveryAddress ?? null,
        feePaise: totals.deliveryFeePaise,
        instructions: body.deliveryInstructions || null,
        updatedByStaffId: staff.id,
      });

      if (body.deductStock) {
        for (const item of body.items) {
          if (!item.variantId) continue;
          const [v] = await db
            .select()
            .from(schema.productVariants)
            .where(eq(schema.productVariants.id, item.variantId))
            .limit(1);
          if (!v) continue;
          const nextQty = Math.max(0, v.stockQty - item.quantity);
          await db
            .update(schema.productVariants)
            .set({ stockQty: nextQty, updatedAt: new Date() })
            .where(eq(schema.productVariants.id, v.id));
          await db.insert(schema.inventoryMovements).values({
            productId: v.productId,
            variantId: v.id,
            movementType: 'sale',
            qtyDelta: nextQty - v.stockQty,
            prevQty: v.stockQty,
            newQty: nextQty,
            reason: `Sold on order ${orderNumber}`,
            orderId: orderRow.id,
            staffUserId: staff.id,
          });
        }
      }

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderRow.id,
        action: 'order_created_by_staff',
        summary: `Created ${body.source} order ${orderNumber} for ${body.customerName} (${formatINRStrict(totals.totalPaise)})`,
        newValues: { orderNumber, source: body.source, totalPaise: totals.totalPaise, orderDate, billingDate },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      const [detailed] = await loadOrderDetails([orderRow], { includeInternal: true, includeInvoices: true });
      return jsonResponse({ order: detailed, lookupCode }, 201);
    }

    // Parse /:orderId(/action)
    const parts = subpath.replace(/^\/+/, '').split('/').filter(Boolean);
    const orderId = parts[0];
    const action = parts[1];

    if (!orderId) throw new HttpError(404, 'Order ID required.');

    // Get full single order + invoice versions + audit history
    if (!action && method === 'GET') {
      await requireStaff(req);
      const [orderRow] = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);
      if (!orderRow) throw new HttpError(404, 'Order not found.');

      const [detailed] = await loadOrderDetails([orderRow], {
        includeInternal: true,
        includeInvoices: true,
      });

      const auditRows = await db
        .select()
        .from(schema.auditEvents)
        .where(eq(schema.auditEvents.entityId, orderId))
        .orderBy(desc(schema.auditEvents.createdAt))
        .limit(100);

      return jsonResponse({
        order: detailed,
        auditEvents: auditRows.map((a) => ({
          id: a.id,
          entityType: a.entityType,
          entityId: a.entityId,
          action: a.action,
          summary: a.summary,
          previousValues: a.previousValues,
          newValues: a.newValues,
          actorType: a.actorType,
          actorId: a.actorId,
          actorName: a.actorName,
          createdAt: a.createdAt.toISOString(),
        })),
      });
    }

    // Manual order edit (dates, billing date, item unit prices, discounts, tax, status, notes)
    // Automatically preserves previous finalized invoice version & logs permanent audit diff!
    if (!action && method === 'PATCH') {
      const staff = await requirePermission(req, 'canEditOrders');
      const body = adminOrderUpdateSchema.parse(await readJson(req));

      const [existing] = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);
      if (!existing) throw new HttpError(404, 'Order not found.');

      // Enforce granular permissions for date editing and price editing
      const dateChangeRequested =
        (body.orderDate !== undefined && new Date(body.orderDate).getTime() !== existing.orderDate.getTime()) ||
        (body.billingDate !== undefined &&
          (body.billingDate ? new Date(body.billingDate).getTime() : null) !==
            (existing.billingDate ? existing.billingDate.getTime() : null));

      if (dateChangeRequested && staff.role !== 'owner' && !staff.permissions.canEditDates) {
        throw new HttpError(403, 'You do not have permission to edit order or billing dates.');
      }

      const existingItems = await db
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, orderId));

      if (body.items !== undefined) {
        const priceModified = body.items.some((item) => {
          if (!item.id) return true;
          const prev = existingItems.find((e) => e.id === item.id);
          return !prev || prev.unitPricePaise !== item.unitPricePaise || prev.lineDiscountPaise !== item.lineDiscountPaise;
        });
        if (priceModified && staff.role !== 'owner' && !staff.permissions.canEditPrices) {
          throw new HttpError(403, 'You do not have permission to manually edit item prices.');
        }
      }

      const previousSnapshot = {
        customerName: existing.customerName,
        customerPhone: existing.customerPhone,
        orderDate: existing.orderDate.toISOString(),
        billingDate: existing.billingDate ? existing.billingDate.toISOString() : null,
        status: existing.status,
        shopConfirmed: existing.shopConfirmed,
        subtotalPaise: existing.subtotalPaise,
        discountPaise: existing.discountPaise,
        deliveryFeePaise: existing.deliveryFeePaise,
        taxLabel: existing.taxLabel,
        taxRateBps: existing.taxRateBps,
        taxInclusive: existing.taxInclusive,
        taxPaise: existing.taxPaise,
        loyaltyDiscountPaise: existing.loyaltyDiscountPaise,
        totalPaise: existing.totalPaise,
        paymentStatus: existing.paymentStatus,
        paymentMethod: existing.paymentMethod,
        internalStaffNotes: existing.internalStaffNotes,
        items: existingItems.map((i) => ({
          sku: i.sku,
          productName: i.productName,
          variantLabel: i.variantLabel,
          quantity: i.quantity,
          unitPricePaise: i.unitPricePaise,
          lineDiscountPaise: i.lineDiscountPaise,
        })),
      };

      const nextItemsForCalc =
        body.items ??
        existingItems.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          sku: i.sku,
          productName: i.productName,
          variantLabel: i.variantLabel,
          quantity: i.quantity,
          unitPricePaise: i.unitPricePaise,
          lineDiscountPaise: i.lineDiscountPaise,
        }));

      const nextDiscountPaise = body.discountPaise ?? existing.discountPaise;
      const nextDeliveryFeePaise = body.deliveryFeePaise ?? existing.deliveryFeePaise;
      const nextLoyaltyDiscountPaise = body.loyaltyDiscountPaise ?? existing.loyaltyDiscountPaise;
      const nextTaxRateBps = body.taxRateBps ?? existing.taxRateBps;
      const nextTaxEnabled = body.taxEnabled ?? nextTaxRateBps > 0;
      const nextTaxInclusive = body.taxInclusive ?? existing.taxInclusive;
      const nextTaxLabel = body.taxLabel !== undefined ? body.taxLabel : existing.taxLabel;

      const totals = calculateOrderTotals({
        items: nextItemsForCalc,
        discountPaise: nextDiscountPaise,
        deliveryFeePaise: nextDeliveryFeePaise,
        loyaltyDiscountPaise: nextLoyaltyDiscountPaise,
        taxEnabled: nextTaxEnabled,
        taxRateBps: nextTaxRateBps,
        taxInclusive: nextTaxInclusive,
      });

      const nextOrderDate = body.orderDate ? new Date(body.orderDate) : existing.orderDate;
      const nextBillingDate =
        body.billingDate === undefined
          ? existing.billingDate
          : body.billingDate === null
            ? null
            : new Date(body.billingDate);

      if (Number.isNaN(nextOrderDate.getTime())) throw new HttpError(400, 'Invalid order date.');
      if (nextBillingDate && Number.isNaN(nextBillingDate.getTime())) throw new HttpError(400, 'Invalid billing date.');

      if (body.items) {
        await db.delete(schema.orderItems).where(eq(schema.orderItems.orderId, orderId));
        await db.insert(schema.orderItems).values(
          body.items.map((item) => ({
            orderId,
            productId: item.productId || null,
            variantId: item.variantId || null,
            sku: item.sku,
            productName: item.productName,
            variantLabel: item.variantLabel || 'Standard',
            quantity: item.quantity,
            originalUnitPricePaise:
              existingItems.find((e) => e.id === item.id)?.originalUnitPricePaise ?? item.unitPricePaise,
            unitPricePaise: item.unitPricePaise,
            lineDiscountPaise: item.lineDiscountPaise,
            lineTotalPaise: Math.max(0, item.quantity * item.unitPricePaise - item.lineDiscountPaise),
          })),
        );
      }

      const [updated] = await db
        .update(schema.orders)
        .set({
          customerName: body.customerName ?? existing.customerName,
          customerPhone: body.customerPhone ?? existing.customerPhone,
          customerEmail:
            body.customerEmail === undefined
              ? existing.customerEmail
              : body.customerEmail
                ? body.customerEmail.toLowerCase()
                : null,
          billingAddress: body.billingAddress !== undefined ? body.billingAddress : existing.billingAddress,
          deliveryAddress: body.deliveryAddress !== undefined ? body.deliveryAddress : existing.deliveryAddress,
          fulfilmentType: body.fulfilmentType ?? existing.fulfilmentType,
          deliveryZoneName:
            body.deliveryZoneName !== undefined ? body.deliveryZoneName : existing.deliveryZoneName,
          deliveryInstructions:
            body.deliveryInstructions !== undefined ? body.deliveryInstructions : existing.deliveryInstructions,
          orderDate: nextOrderDate,
          billingDate: nextBillingDate,
          status: body.status ?? existing.status,
          shopConfirmed: body.shopConfirmed ?? existing.shopConfirmed,
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          deliveryFeePaise: totals.deliveryFeePaise,
          taxLabel: nextTaxEnabled ? nextTaxLabel || 'Tax' : null,
          taxRateBps: nextTaxEnabled ? nextTaxRateBps : 0,
          taxInclusive: nextTaxInclusive,
          taxPaise: totals.taxPaise,
          loyaltyPointsRedeemed: body.loyaltyPointsRedeemed ?? existing.loyaltyPointsRedeemed,
          loyaltyDiscountPaise: totals.loyaltyDiscountPaise,
          totalPaise: totals.totalPaise,
          paymentMethod: body.paymentMethod !== undefined ? body.paymentMethod : existing.paymentMethod,
          paymentStatus: body.paymentStatus ?? existing.paymentStatus,
          internalStaffNotes:
            body.internalStaffNotes !== undefined ? body.internalStaffNotes : existing.internalStaffNotes,
          customerNotes: body.customerNotes !== undefined ? body.customerNotes : existing.customerNotes,
          updatedByStaffId: staff.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, orderId))
        .returning();

      // Recompute payment status if total changed
      if (totals.totalPaise !== existing.totalPaise && body.paymentStatus === undefined) {
        await recomputeOrderPaymentTotals(orderId);
      }

      // If invoice was already finalized AND billing-relevant fields changed, create a NEW immutable invoice version!
      const billingChanged =
        totals.totalPaise !== existing.totalPaise ||
        totals.subtotalPaise !== existing.subtotalPaise ||
        totals.discountPaise !== existing.discountPaise ||
        totals.deliveryFeePaise !== existing.deliveryFeePaise ||
        totals.taxPaise !== existing.taxPaise ||
        dateChangeRequested ||
        body.items !== undefined ||
        (body.customerName !== undefined && body.customerName !== existing.customerName);

      let newInvoiceVersion = null;
      if (existing.invoiceFinalized && billingChanged) {
        newInvoiceVersion = await createInvoiceVersionSnapshot({
          orderId,
          reasonForChange: body.reasonForChange || 'Manual order/invoice revision by staff',
          staffUserId: staff.id,
        });
      }

      const changedKeys: string[] = [];
      if (body.orderDate && nextOrderDate.toISOString() !== existing.orderDate.toISOString()) changedKeys.push('order date');
      if (body.billingDate !== undefined && (nextBillingDate?.toISOString() ?? null) !== (existing.billingDate?.toISOString() ?? null)) changedKeys.push('billing date');
      if (body.items) changedKeys.push('items/prices');
      if (body.status && body.status !== existing.status) changedKeys.push(`status (${existing.status} → ${body.status})`);
      if (body.discountPaise !== undefined && body.discountPaise !== existing.discountPaise) changedKeys.push('discount');
      if (body.deliveryFeePaise !== undefined && body.deliveryFeePaise !== existing.deliveryFeePaise) changedKeys.push('delivery fee');
      if (body.taxRateBps !== undefined && body.taxRateBps !== existing.taxRateBps) changedKeys.push('tax rate');
      if (body.shopConfirmed !== undefined && body.shopConfirmed !== existing.shopConfirmed) changedKeys.push('shop confirmation');

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderId,
        action: newInvoiceVersion ? 'order_and_invoice_revised' : 'order_updated',
        summary: `Updated order ${existing.orderNumber}: ${changedKeys.join(', ') || 'details'}${body.reasonForChange ? ` — ${body.reasonForChange}` : ''}${newInvoiceVersion ? ` (Created Invoice v${newInvoiceVersion.version})` : ''}`,
        previousValues: previousSnapshot,
        newValues: {
          customerName: updated.customerName,
          customerPhone: updated.customerPhone,
          orderDate: updated.orderDate.toISOString(),
          billingDate: updated.billingDate ? updated.billingDate.toISOString() : null,
          status: updated.status,
          shopConfirmed: updated.shopConfirmed,
          subtotalPaise: updated.subtotalPaise,
          discountPaise: updated.discountPaise,
          deliveryFeePaise: updated.deliveryFeePaise,
          taxLabel: updated.taxLabel,
          taxRateBps: updated.taxRateBps,
          taxInclusive: updated.taxInclusive,
          taxPaise: updated.taxPaise,
          loyaltyDiscountPaise: updated.loyaltyDiscountPaise,
          totalPaise: updated.totalPaise,
          paymentStatus: updated.paymentStatus,
          paymentMethod: updated.paymentMethod,
          internalStaffNotes: updated.internalStaffNotes,
          items: body.items ?? undefined,
          reasonForChange: body.reasonForChange ?? null,
        },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      const [reloaded] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
      const [detailed] = await loadOrderDetails([reloaded], { includeInternal: true, includeInvoices: true });
      return jsonResponse({ order: detailed, newInvoiceVersion });
    }

    // Finalize / issue invoice snapshot
    if (action === 'finalize-invoice' && method === 'POST') {
      const staff = await requirePermission(req, 'canEditOrders');
      const body = (await readJson(req).catch(() => ({}))) as { reasonForChange?: string; billingDate?: string };

      if (body.billingDate) {
        if (staff.role !== 'owner' && !staff.permissions.canEditDates) {
          throw new HttpError(403, 'You do not have permission to edit billing dates.');
        }
        const dt = new Date(body.billingDate);
        if (!Number.isNaN(dt.getTime())) {
          await db.update(schema.orders).set({ billingDate: dt }).where(eq(schema.orders.id, orderId));
        }
      }

      const invoice = await createInvoiceVersionSnapshot({
        orderId,
        reasonForChange: body.reasonForChange || null,
        staffUserId: staff.id,
      });

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderId,
        action: 'invoice_issued',
        summary: `Issued invoice ${invoice.invoiceNumber} v${invoice.version}`,
        newValues: { invoiceNumber: invoice.invoiceNumber, version: invoice.version, billingDate: invoice.billingDate },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ invoice }, 201);
    }

    // Record payment
    if (action === 'payments' && method === 'POST') {
      const staff = await requirePermission(req, 'canEditOrders');
      const body = recordPaymentSchema.parse(await readJson(req));

      // Never allow recording an online payment as confirmed without server-side gateway verification
      if (body.method === 'online' && body.status === 'confirmed') {
        throw new HttpError(
          400,
          'Online payments can only be marked confirmed via verified payment gateway webhooks. Record UPI/Bank/Cash manually instead.',
        );
      }

      const [orderRow] = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);
      if (!orderRow) throw new HttpError(404, 'Order not found.');

      const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();
      const [payment] = await db
        .insert(schema.payments)
        .values({
          orderId,
          amountPaise: body.amountPaise,
          method: body.method,
          status: body.status,
          reference: body.reference || null,
          provider: body.method === 'online' ? process.env.ONLINE_PAYMENT_PROVIDER || 'unconfigured' : 'manual',
          verifiedServerSide: body.method !== 'online',
          paidAt: Number.isNaN(paidAt.getTime()) ? new Date() : paidAt,
          notes: body.notes || null,
          recordedByStaffId: staff.id,
          isSample: orderRow.isSample,
        })
        .returning();

      const updatedTotals = await recomputeOrderPaymentTotals(orderId);

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderId,
        action: 'payment_recorded',
        summary: `Recorded ${body.method} payment of ${formatINRStrict(body.amountPaise)} (${body.status})`,
        newValues: { paymentId: payment.id, ...body, ...updatedTotals },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ payment, ...updatedTotals }, 201);
    }

    // Update delivery status
    if (action === 'delivery' && method === 'PATCH') {
      const staff = await requirePermission(req, 'canEditOrders');
      const body = deliveryUpdateSchema.parse(await readJson(req));

      const [existing] = await db
        .select()
        .from(schema.deliveries)
        .where(eq(schema.deliveries.orderId, orderId))
        .limit(1);
      if (!existing) throw new HttpError(404, 'Delivery record not found.');

      const [updated] = await db
        .update(schema.deliveries)
        .set({
          status: body.status,
          zoneName: body.zoneName !== undefined ? body.zoneName : existing.zoneName,
          instructions: body.instructions !== undefined ? body.instructions : existing.instructions,
          scheduledDate:
            body.scheduledDate === undefined
              ? existing.scheduledDate
              : body.scheduledDate
                ? new Date(body.scheduledDate)
                : null,
          deliveredAt: body.status === 'delivered' ? new Date() : existing.deliveredAt,
          staffNotes: body.staffNotes !== undefined ? body.staffNotes : existing.staffNotes,
          updatedByStaffId: staff.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.deliveries.orderId, orderId))
        .returning();

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderId,
        action: 'delivery_updated',
        summary: `Delivery status updated: ${existing.status} → ${body.status}`,
        previousValues: { status: existing.status, staffNotes: existing.staffNotes },
        newValues: { status: updated.status, staffNotes: updated.staffNotes },
        actorType: 'staff',
        actorId: staff.id,
        actorName: staff.name,
      });

      return jsonResponse({ delivery: updated });
    }

    // WhatsApp message builder (click-to-chat fallback when WhatsApp Business API credentials absent)
    if (action === 'whatsapp-message' && method === 'POST') {
      await requireStaff(req);
      const { type } = (await readJson(req)) as {
        type: 'orderUpdate' | 'invoiceShare' | 'eyeCheckupReminder' | 'loyaltyOffer' | 'newDesignAlert';
      };

      const [orderRow] = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);
      if (!orderRow) throw new HttpError(404, 'Order not found.');

      const settings = await ensureStoreSettings();
      const template = settings.whatsappTemplates[type] ?? settings.whatsappTemplates.orderUpdate;
      const message = fillTemplate(template, {
        name: orderRow.customerName,
        orderNumber: orderRow.orderNumber,
        status: orderRow.status,
        total: formatINRStrict(orderRow.totalPaise),
        invoiceNumber: orderRow.currentInvoiceNumber || 'Pending',
        billingDate: orderRow.billingDate ? formatDateIN(orderRow.billingDate.toISOString()) : 'Pending',
        points: '0',
      });

      const clickToChatUrl = buildWhatsappUrl(orderRow.customerPhone, message);
      return jsonResponse({
        automatedAvailable: isWhatsappApiConfigured(),
        mode: isWhatsappApiConfigured() ? 'business_api_ready' : 'click_to_chat_fallback',
        note: isWhatsappApiConfigured()
          ? 'WhatsApp Business API credentials detected.'
          : 'Automated WhatsApp messaging requires WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID. Use the click-to-chat link below to send manually.',
        message,
        clickToChatUrl,
      });
    }

    throw new HttpError(404, 'Admin orders endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/admin-orders', '/api/admin-orders/*'],
};
