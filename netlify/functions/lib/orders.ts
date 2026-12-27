import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type {
  DeliveryDTO,
  DeliveryStatus,
  InvoiceSnapshot,
  InvoiceVersionDTO,
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  PaymentDTO,
  PaymentStatus,
} from '../../../shared/types';
import { getDb, schema } from './db';
import { ensureStoreSettings } from './settings';

export async function nextOrderNumber(): Promise<string> {
  const settings = await ensureStoreSettings();
  const db = getDb();
  const [updated] = await db
    .update(schema.storeSettings)
    .set({ nextOrderSeq: sql`${schema.storeSettings.nextOrderSeq} + 1` })
    .where(eq(schema.storeSettings.id, 1))
    .returning({ seq: schema.storeSettings.nextOrderSeq, prefix: schema.storeSettings.orderPrefix });
  const seqNum = (updated?.seq ?? settings.nextOrderSeq + 1) - 1;
  const year = new Date().getFullYear();
  return `${updated?.prefix || 'KO'}-${year}-${String(seqNum).padStart(4, '0')}`;
}

export async function nextInvoiceNumber(): Promise<string> {
  const settings = await ensureStoreSettings();
  const db = getDb();
  const [updated] = await db
    .update(schema.storeSettings)
    .set({ nextInvoiceSeq: sql`${schema.storeSettings.nextInvoiceSeq} + 1` })
    .where(eq(schema.storeSettings.id, 1))
    .returning({ seq: schema.storeSettings.nextInvoiceSeq, prefix: schema.storeSettings.invoicePrefix });
  const seqNum = (updated?.seq ?? settings.nextInvoiceSeq + 1) - 1;
  const year = new Date().getFullYear();
  return `${updated?.prefix || 'KO-INV'}-${year}-${String(seqNum).padStart(4, '0')}`;
}

export function mapOrderItem(row: typeof schema.orderItems.$inferSelect): OrderItemDTO {
  return {
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    sku: row.sku,
    productName: row.productName,
    variantLabel: row.variantLabel,
    quantity: row.quantity,
    originalUnitPricePaise: row.originalUnitPricePaise,
    unitPricePaise: row.unitPricePaise,
    lineDiscountPaise: row.lineDiscountPaise,
    lineTotalPaise: row.lineTotalPaise,
  };
}

export function mapPayment(row: typeof schema.payments.$inferSelect): PaymentDTO {
  return {
    id: row.id,
    orderId: row.orderId,
    amountPaise: row.amountPaise,
    method: row.method,
    status: row.status,
    reference: row.reference,
    provider: row.provider,
    verifiedServerSide: row.verifiedServerSide,
    paidAt: row.paidAt.toISOString(),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapDelivery(row: typeof schema.deliveries.$inferSelect): DeliveryDTO {
  return {
    id: row.id,
    orderId: row.orderId,
    method: row.method as 'pickup' | 'delivery',
    status: row.status as DeliveryStatus,
    zoneName: row.zoneName,
    address: row.address ?? null,
    feePaise: row.feePaise,
    instructions: row.instructions,
    scheduledDate: row.scheduledDate ? row.scheduledDate.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    staffNotes: row.staffNotes,
  };
}

export function mapInvoiceVersion(row: typeof schema.invoiceVersions.$inferSelect): InvoiceVersionDTO {
  return {
    id: row.id,
    orderId: row.orderId,
    invoiceNumber: row.invoiceNumber,
    version: row.version,
    isCurrent: row.isCurrent,
    billingDate: row.billingDate.toISOString(),
    orderDate: row.orderDate.toISOString(),
    reasonForChange: row.reasonForChange,
    snapshot: row.snapshot,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function loadOrderDetails(
  orderRows: (typeof schema.orders.$inferSelect)[],
  options: { includeInternal?: boolean; includeInvoices?: boolean } = {},
): Promise<OrderDTO[]> {
  if (orderRows.length === 0) return [];
  const db = getDb();
  const ids = orderRows.map((o) => o.id);

  const [items, payRows, delRows, invRows] = await Promise.all([
    db
      .select()
      .from(schema.orderItems)
      .where(inArray(schema.orderItems.orderId, ids))
      .orderBy(asc(schema.orderItems.createdAt)),
    db
      .select()
      .from(schema.payments)
      .where(inArray(schema.payments.orderId, ids))
      .orderBy(desc(schema.payments.paidAt)),
    db.select().from(schema.deliveries).where(inArray(schema.deliveries.orderId, ids)),
    options.includeInvoices
      ? db
          .select()
          .from(schema.invoiceVersions)
          .where(inArray(schema.invoiceVersions.orderId, ids))
          .orderBy(desc(schema.invoiceVersions.version))
      : Promise.resolve([]),
  ]);

  const itemsMap = new Map<string, OrderItemDTO[]>();
  for (const it of items) {
    const list = itemsMap.get(it.orderId) ?? [];
    list.push(mapOrderItem(it));
    itemsMap.set(it.orderId, list);
  }
  const payMap = new Map<string, PaymentDTO[]>();
  for (const p of payRows) {
    const list = payMap.get(p.orderId) ?? [];
    list.push(mapPayment(p));
    payMap.set(p.orderId, list);
  }
  const delMap = new Map<string, DeliveryDTO>();
  for (const d of delRows) {
    delMap.set(d.orderId, mapDelivery(d));
  }
  const invMap = new Map<string, InvoiceVersionDTO[]>();
  for (const inv of invRows) {
    const list = invMap.get(inv.orderId) ?? [];
    list.push(mapInvoiceVersion(inv));
    invMap.set(inv.orderId, list);
  }

  return orderRows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    source: o.source as 'website' | 'in_store' | 'phone',
    customerId: o.customerId,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    customerEmail: o.customerEmail,
    billingAddress: o.billingAddress ?? null,
    deliveryAddress: o.deliveryAddress ?? null,
    fulfilmentType: o.fulfilmentType as 'pickup' | 'delivery',
    deliveryZoneName: o.deliveryZoneName,
    deliveryInstructions: o.deliveryInstructions,
    orderDate: o.orderDate.toISOString(),
    billingDate: o.billingDate ? o.billingDate.toISOString() : null,
    status: o.status as OrderStatus,
    shopConfirmed: o.shopConfirmed,
    subtotalPaise: o.subtotalPaise,
    discountPaise: o.discountPaise,
    deliveryFeePaise: o.deliveryFeePaise,
    taxLabel: o.taxLabel,
    taxRateBps: o.taxRateBps,
    taxInclusive: o.taxInclusive,
    taxPaise: o.taxPaise,
    loyaltyPointsRedeemed: o.loyaltyPointsRedeemed,
    loyaltyDiscountPaise: o.loyaltyDiscountPaise,
    totalPaise: o.totalPaise,
    paidPaise: o.paidPaise,
    paymentStatus: o.paymentStatus as PaymentStatus,
    paymentMethod: o.paymentMethod,
    customerNotes: o.customerNotes,
    ...(options.includeInternal ? { internalStaffNotes: o.internalStaffNotes } : {}),
    currentInvoiceNumber: o.currentInvoiceNumber,
    currentInvoiceVersion: o.currentInvoiceVersion,
    invoiceFinalized: o.invoiceFinalized,
    isSample: o.isSample,
    items: itemsMap.get(o.id) ?? [],
    payments: payMap.get(o.id) ?? [],
    delivery: delMap.get(o.id) ?? null,
    ...(options.includeInvoices ? { invoiceVersions: invMap.get(o.id) ?? [] } : {}),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  }));
}

export async function createInvoiceVersionSnapshot(input: {
  orderId: string;
  reasonForChange: string | null;
  staffUserId: string | null;
}): Promise<InvoiceVersionDTO> {
  const db = getDb();
  const [orderRow] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, input.orderId))
    .limit(1);
  if (!orderRow) throw new Error('Order not found');

  const [settings, items, payRows] = await Promise.all([
    ensureStoreSettings(),
    db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, orderRow.id))
      .orderBy(asc(schema.orderItems.createdAt)),
    db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, orderRow.id))
      .orderBy(asc(schema.payments.paidAt)),
  ]);

  const invoiceNumber = orderRow.currentInvoiceNumber || (await nextInvoiceNumber());
  const nextVersion = orderRow.currentInvoiceVersion + 1;
  const billingDate = orderRow.billingDate ?? new Date();

  const snapshot: InvoiceSnapshot = {
    invoiceNumber,
    version: nextVersion,
    orderNumber: orderRow.orderNumber,
    orderDate: orderRow.orderDate.toISOString(),
    billingDate: billingDate.toISOString(),
    reasonForChange: input.reasonForChange,
    shop: {
      name: settings.businessName,
      location: settings.location,
      phone: settings.phone,
      email: settings.email,
      gstNumber: settings.gstNumber,
    },
    customer: {
      name: orderRow.customerName,
      phone: orderRow.customerPhone,
      email: orderRow.customerEmail,
      billingAddress: orderRow.billingAddress ?? null,
      deliveryAddress: orderRow.deliveryAddress ?? null,
    },
    fulfilmentType: orderRow.fulfilmentType as 'pickup' | 'delivery',
    items: items.map((it) => ({
      sku: it.sku,
      productName: it.productName,
      variantLabel: it.variantLabel,
      quantity: it.quantity,
      unitPricePaise: it.unitPricePaise,
      lineDiscountPaise: it.lineDiscountPaise,
      lineTotalPaise: it.lineTotalPaise,
    })),
    totals: {
      subtotalPaise: orderRow.subtotalPaise,
      discountPaise: orderRow.discountPaise,
      deliveryFeePaise: orderRow.deliveryFeePaise,
      taxLabel: orderRow.taxLabel,
      taxRateBps: orderRow.taxRateBps,
      taxInclusive: orderRow.taxInclusive,
      taxPaise: orderRow.taxPaise,
      loyaltyPointsRedeemed: orderRow.loyaltyPointsRedeemed,
      loyaltyDiscountPaise: orderRow.loyaltyDiscountPaise,
      totalPaise: orderRow.totalPaise,
      paidPaise: orderRow.paidPaise,
    },
    payments: payRows.map((p) => ({
      amountPaise: p.amountPaise,
      method: p.method,
      status: p.status,
      reference: p.reference,
      paidAt: p.paidAt.toISOString(),
    })),
    isSample: orderRow.isSample,
  };

  // Mark any previous versions as non-current (immutable archive preserved!)
  await db
    .update(schema.invoiceVersions)
    .set({ isCurrent: false })
    .where(eq(schema.invoiceVersions.orderId, orderRow.id));

  const [created] = await db
    .insert(schema.invoiceVersions)
    .values({
      orderId: orderRow.id,
      invoiceNumber,
      version: nextVersion,
      isCurrent: true,
      billingDate,
      orderDate: orderRow.orderDate,
      reasonForChange: input.reasonForChange,
      snapshot,
      createdByStaffId: input.staffUserId,
    })
    .returning();

  await db
    .update(schema.orders)
    .set({
      currentInvoiceNumber: invoiceNumber,
      currentInvoiceVersion: nextVersion,
      invoiceFinalized: true,
      billingDate,
      updatedAt: new Date(),
    })
    .where(eq(schema.orders.id, orderRow.id));

  return mapInvoiceVersion(created);
}

export async function recomputeOrderPaymentTotals(orderId: string): Promise<{
  paidPaise: number;
  paymentStatus: PaymentStatus;
}> {
  const db = getDb();
  const [orderRow] = await db
    .select({ totalPaise: schema.orders.totalPaise })
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1);
  if (!orderRow) throw new Error('Order not found');

  const payRows = await db.select().from(schema.payments).where(eq(schema.payments.orderId, orderId));

  let paidPaise = 0;
  let refundedPaise = 0;
  for (const p of payRows) {
    if (p.status === 'confirmed') paidPaise += p.amountPaise;
    else if (p.status === 'refunded') refundedPaise += p.amountPaise;
  }

  let paymentStatus: PaymentStatus = 'pending';
  if (paidPaise <= 0 && refundedPaise > 0) paymentStatus = 'refunded';
  else if (paidPaise >= orderRow.totalPaise && orderRow.totalPaise > 0) paymentStatus = 'paid';
  else if (paidPaise > 0) paymentStatus = 'partially_paid';

  await db
    .update(schema.orders)
    .set({ paidPaise, paymentStatus, updatedAt: new Date() })
    .where(eq(schema.orders.id, orderId));

  return { paidPaise, paymentStatus };
}
