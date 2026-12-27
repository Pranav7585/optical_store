import type { Config, Context } from '@netlify/functions';
import { desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { calculateOrderTotals } from '../../shared/utils';
import { generateLookupCode, hashToken, timingSafeEqualStrings } from './lib/auth';
import { getDb, schema } from './lib/db';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  getApiSubpath,
  jsonResponse,
  readJson,
} from './lib/http';
import { loadOrderDetails, nextOrderNumber } from './lib/orders';
import { getCustomerSession, requireCustomer, writeAuditEvent } from './lib/session';
import { ensureStoreSettings } from './lib/settings';
import { checkoutOrderSchema } from './lib/validation';

const lookupSchema = z.object({
  orderNumber: z.string().trim().min(3).max(40),
  verification: z.string().trim().min(4).max(40), // Lookup code OR last 4+ digits of phone number
});

export default async function handler(req: Request, _context: Context): Promise<Response> {
  try {
    assertSameOrigin(req);
    const subpath = getApiSubpath(req, 'orders');
    const method = req.method.toUpperCase();
    const db = getDb();

    // Logged-in customer's own orders ONLY
    if (subpath === '/mine' && method === 'GET') {
      const customer = await requireCustomer(req);
      const rows = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.customerId, customer.id))
        .orderBy(desc(schema.orders.orderDate));

      const detailed = await loadOrderDetails(rows, { includeInternal: false, includeInvoices: true });
      return jsonResponse({ orders: detailed });
    }

    // Secure guest / customer order status lookup
    if (subpath === '/lookup' && method === 'POST') {
      const body = lookupSchema.parse(await readJson(req));
      const [orderRow] = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.orderNumber, body.orderNumber.toUpperCase()))
        .limit(1);

      if (!orderRow) {
        throw new HttpError(404, 'No matching order found. Please check your order number and verification code.');
      }

      const tokenCandidateHash = hashToken(body.verification.toUpperCase());
      const matchesToken = timingSafeEqualStrings(tokenCandidateHash, orderRow.lookupTokenHash);

      const inputDigits = body.verification.replace(/\D/g, '');
      const phoneDigits = orderRow.customerPhone.replace(/\D/g, '');
      const matchesPhone =
        inputDigits.length >= 4 &&
        phoneDigits.length >= 4 &&
        (phoneDigits === inputDigits || phoneDigits.endsWith(inputDigits));

      if (!matchesToken && !matchesPhone) {
        throw new HttpError(404, 'No matching order found. Please check your order number and verification code.');
      }

      const [detailed] = await loadOrderDetails([orderRow], {
        includeInternal: false,
        includeInvoices: false,
      });

      // Return only safe public lookup fields (mask street address slightly for privacy when looked up by last-4)
      const safeOrder = matchesToken
        ? detailed
        : {
            ...detailed,
            customerEmail: null,
            billingAddress: null,
            deliveryAddress: detailed.deliveryAddress
              ? {
                  ...detailed.deliveryAddress,
                  line1: 'Confirmed on order',
                  line2: undefined,
                }
              : null,
          };

      return jsonResponse({ order: safeOrder });
    }

    // Guest or logged-in customer checkout (STRICT server-side price, tax, and delivery recalculation!)
    if (subpath === '/checkout' && method === 'POST') {
      const body = checkoutOrderSchema.parse(await readJson(req));
      const settings = await ensureStoreSettings();
      const customerSession = await getCustomerSession(req);

      const variantIds = Array.from(new Set(body.items.map((i) => i.variantId)));
      const variantRows = await db
        .select()
        .from(schema.productVariants)
        .where(inArray(schema.productVariants.id, variantIds));

      if (variantRows.length === 0) {
        throw new HttpError(400, 'Selected products were not found.');
      }

      const productIds = Array.from(new Set(variantRows.map((v) => v.productId)));
      const productRows = await db
        .select()
        .from(schema.products)
        .where(inArray(schema.products.id, productIds));

      const variantMap = new Map(variantRows.map((v) => [v.id, v]));
      const productMap = new Map(productRows.map((p) => [p.id, p]));

      const preparedItems: Array<{
        productId: string;
        variantId: string;
        sku: string;
        productName: string;
        variantLabel: string;
        quantity: number;
        originalUnitPricePaise: number;
        unitPricePaise: number;
        lineDiscountPaise: number;
        lineTotalPaise: number;
      }> = [];

      let containsSample = false;

      for (const reqItem of body.items) {
        const variant = variantMap.get(reqItem.variantId);
        if (!variant || !variant.active) {
          throw new HttpError(400, 'One of the selected variants is no longer available.');
        }
        const product = productMap.get(variant.productId);
        if (!product || product.archived) {
          throw new HttpError(400, 'One of the selected products is no longer available.');
        }
        if (product.isSample || variant.isSample) containsSample = true;

        const base = variant.priceOverridePaise ?? product.basePricePaise;
        const disc = Math.min(base, variant.discountOverridePaise ?? product.discountPaise);
        const unitPricePaise = Math.max(0, base - disc);
        const lineTotalPaise = unitPricePaise * reqItem.quantity;

        preparedItems.push({
          productId: product.id,
          variantId: variant.id,
          sku: variant.sku,
          productName: product.name,
          variantLabel: variant.variantLabel || `${variant.color} / ${variant.size}`,
          quantity: reqItem.quantity,
          originalUnitPricePaise: base,
          unitPricePaise,
          lineDiscountPaise: 0,
          lineTotalPaise,
        });
      }

      // Compute delivery fee strictly server-side from owner-configured deliveryRules
      let deliveryFeePaise = 0;
      let deliveryZoneName: string | null = null;
      if (body.fulfilmentType === 'delivery') {
        if (!body.deliveryAddress) {
          throw new HttpError(400, 'Delivery address is required for local delivery.');
        }
        const rules = settings.deliveryRules;
        const zone = body.deliveryZoneId
          ? rules.zones.find((z) => z.id === body.deliveryZoneId && z.active)
          : undefined;
        if (zone) {
          deliveryFeePaise = zone.feePaise;
          deliveryZoneName = zone.name;
        } else {
          deliveryFeePaise = rules.defaultFeePaise ?? 0;
          deliveryZoneName = 'To be confirmed by shop';
        }
      }

      const rawSubtotal = preparedItems.reduce((s, i) => s + i.lineTotalPaise, 0);
      if (
        body.fulfilmentType === 'delivery' &&
        settings.deliveryRules.freeAbovePaise !== null &&
        rawSubtotal >= settings.deliveryRules.freeAbovePaise
      ) {
        deliveryFeePaise = 0;
      }

      // Never allow browser to assert payment success — always pending until confirmed server-side
      const allowedMethodCodes = new Set(
        settings.acceptedPaymentMethods.filter((m) => m.enabled).map((m) => m.code),
      );
      const paymentMethod = allowedMethodCodes.has(body.paymentMethod) ? body.paymentMethod : 'cash';

      const totals = calculateOrderTotals({
        items: preparedItems,
        discountPaise: 0,
        deliveryFeePaise,
        loyaltyDiscountPaise: 0,
        taxEnabled: settings.taxEnabled,
        taxRateBps: settings.taxRateBps,
        taxInclusive: settings.taxInclusive,
      });

      // Upsert or link customer
      let customerId: string | null = customerSession?.id ?? null;
      if (!customerId && body.customerEmail) {
        const [existingByEmail] = await db
          .select({ id: schema.customers.id })
          .from(schema.customers)
          .where(eq(schema.customers.email, body.customerEmail.toLowerCase()))
          .limit(1);
        if (existingByEmail) {
          customerId = existingByEmail.id;
        }
      }
      if (!customerId) {
        const [createdCustomer] = await db
          .insert(schema.customers)
          .values({
            name: body.customerName,
            phone: body.customerPhone,
            email: body.customerEmail ? body.customerEmail.toLowerCase() : null,
            defaultAddress: body.deliveryAddress ?? body.billingAddress ?? null,
            promoOptIn: body.promoOptIn ?? false,
            orderUpdatesOptIn: body.orderUpdatesOptIn ?? true,
            eyeCheckupReminderOptIn: body.eyeCheckupReminderOptIn ?? false,
            loyaltyOptIn: body.loyaltyOptIn ?? false,
            consentUpdatedAt: new Date(),
            isSample: containsSample,
          })
          .returning({ id: schema.customers.id });
        customerId = createdCustomer.id;
      } else if (customerSession) {
        await db
          .update(schema.customers)
          .set({
            promoOptIn: body.promoOptIn ?? customerSession.promoOptIn,
            orderUpdatesOptIn: body.orderUpdatesOptIn ?? customerSession.orderUpdatesOptIn,
            eyeCheckupReminderOptIn: body.eyeCheckupReminderOptIn ?? customerSession.eyeCheckupReminderOptIn,
            loyaltyOptIn: body.loyaltyOptIn ?? customerSession.loyaltyOptIn,
            consentUpdatedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.customers.id, customerId));
      }

      const orderNumber = await nextOrderNumber();
      const lookupCode = generateLookupCode();

      const [orderRow] = await db
        .insert(schema.orders)
        .values({
          orderNumber,
          lookupTokenHash: hashToken(lookupCode),
          source: 'website',
          customerId,
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerEmail: body.customerEmail ? body.customerEmail.toLowerCase() : null,
          billingAddress: body.billingAddress ?? body.deliveryAddress ?? null,
          deliveryAddress: body.fulfilmentType === 'delivery' ? body.deliveryAddress ?? null : null,
          fulfilmentType: body.fulfilmentType,
          deliveryZoneName,
          deliveryInstructions: body.deliveryInstructions || null,
          orderDate: new Date(),
          billingDate: null,
          status: 'Received',
          shopConfirmed: false, // Pending until shop confirms availability, price & delivery!
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          deliveryFeePaise: totals.deliveryFeePaise,
          taxLabel: settings.taxEnabled ? settings.taxLabel : null,
          taxRateBps: settings.taxEnabled ? settings.taxRateBps : 0,
          taxInclusive: settings.taxInclusive,
          taxPaise: totals.taxPaise,
          loyaltyPointsRedeemed: 0,
          loyaltyDiscountPaise: 0,
          totalPaise: totals.totalPaise,
          paidPaise: 0,
          paymentStatus: 'pending',
          paymentMethod,
          customerNotes: body.customerNotes || null,
          isSample: containsSample,
        })
        .returning();

      await Promise.all([
        db.insert(schema.orderItems).values(
          preparedItems.map((item) => ({
            orderId: orderRow.id,
            ...item,
          })),
        ),
        db.insert(schema.deliveries).values({
          orderId: orderRow.id,
          method: body.fulfilmentType,
          status: 'pending_confirmation',
          zoneName: deliveryZoneName,
          address: body.fulfilmentType === 'delivery' ? body.deliveryAddress ?? null : null,
          feePaise: totals.deliveryFeePaise,
          instructions: body.deliveryInstructions || null,
        }),
      ]);

      await writeAuditEvent({
        entityType: 'order',
        entityId: orderRow.id,
        action: 'website_order_placed',
        summary: `Website order ${orderNumber} placed by ${body.customerName} (awaiting shop confirmation)`,
        newValues: { orderNumber, totalPaise: totals.totalPaise, itemCount: preparedItems.length },
        actorType: 'customer',
        actorId: customerId,
        actorName: body.customerName,
      });

      const [detailed] = await loadOrderDetails([orderRow], {
        includeInternal: false,
        includeInvoices: false,
      });

      return jsonResponse(
        {
          order: detailed,
          lookupCode,
          confirmationNotice: settings.confirmationNotice,
        },
        201,
      );
    }

    throw new HttpError(404, 'Orders endpoint not found.');
  } catch (err) {
    return errorResponse(err);
  }
}

export const config: Config = {
  path: ['/api/orders', '/api/orders/*'],
};
