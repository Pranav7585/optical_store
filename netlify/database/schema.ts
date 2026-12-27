import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type {
  AddressInfo,
  DeliveryRulesConfig,
  InvoiceSnapshot,
  OpeningHourEntry,
  PaymentMethodConfig,
  StaffPermissions,
  WhatsappTemplatesConfig,
} from '../../shared/types';

export const staffUsers = pgTable('staff_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone'),
  role: text('role').notNull().default('staff'), // 'owner' | 'staff'
  permissions: jsonb('permissions').$type<StaffPermissions>().notNull(),
  passwordHash: text('password_hash').notNull(),
  active: boolean('active').notNull().default(true),
  isSample: boolean('is_sample').notNull().default(false),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const staffSessions = pgTable(
  'staff_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    staffUserId: uuid('staff_user_id')
      .notNull()
      .references(() => staffUsers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('staff_sessions_user_idx').on(table.staffUserId)],
);

export const storeSettings = pgTable('store_settings', {
  id: integer('id').primaryKey(), // Always 1
  businessName: text('business_name').notNull(),
  location: text('location').notNull(),
  currency: text('currency').notNull().default('INR'),
  phone: text('phone'),
  whatsappNumber: text('whatsapp_number'),
  email: text('email'),
  instagramUrl: text('instagram_url'),
  facebookUrl: text('facebook_url'),
  openingHours: jsonb('opening_hours').$type<OpeningHourEntry[]>().notNull().default([]),
  openingHoursConfirmed: boolean('opening_hours_confirmed').notNull().default(false),
  eyeTestingDescription: text('eye_testing_description').notNull(),
  freeEyeCheckupEnabled: boolean('free_eye_checkup_enabled').notNull().default(false),
  freeEyeCheckupTerms: text('free_eye_checkup_terms'),
  confirmationNotice: text('confirmation_notice').notNull(),
  taxEnabled: boolean('tax_enabled').notNull().default(false),
  taxLabel: text('tax_label').notNull().default('GST'),
  taxRateBps: integer('tax_rate_bps').notNull().default(0),
  taxInclusive: boolean('tax_inclusive').notNull().default(false),
  gstNumber: text('gst_number'),
  invoicePrefix: text('invoice_prefix').notNull().default('KO-INV'),
  orderPrefix: text('order_prefix').notNull().default('KO'),
  nextInvoiceSeq: integer('next_invoice_seq').notNull().default(1),
  nextOrderSeq: integer('next_order_seq').notNull().default(1),
  acceptedPaymentMethods: jsonb('accepted_payment_methods').$type<PaymentMethodConfig[]>().notNull(),
  onlinePaymentsEnabled: boolean('online_payments_enabled').notNull().default(false),
  deliveryRules: jsonb('delivery_rules').$type<DeliveryRulesConfig>().notNull(),
  loyaltyEnabled: boolean('loyalty_enabled').notNull().default(false),
  loyaltyEarnRatePaisePerPoint: integer('loyalty_earn_rate_paise_per_point').notNull().default(10000),
  loyaltyPointValuePaise: integer('loyalty_point_value_paise').notNull().default(100),
  loyaltyTerms: text('loyalty_terms'),
  prescriptionFeatureEnabled: boolean('prescription_feature_enabled').notNull().default(false),
  privacyNotice: text('privacy_notice').notNull(),
  whatsappTemplates: jsonb('whatsapp_templates').$type<WhatsappTemplatesConfig>().notNull(),
  updatedByStaffId: uuid('updated_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    passwordHash: text('password_hash'),
    defaultAddress: jsonb('default_address').$type<AddressInfo | null>(),
    promoOptIn: boolean('promo_opt_in').notNull().default(false),
    orderUpdatesOptIn: boolean('order_updates_opt_in').notNull().default(true),
    eyeCheckupReminderOptIn: boolean('eye_checkup_reminder_opt_in').notNull().default(false),
    loyaltyOptIn: boolean('loyalty_opt_in').notNull().default(false),
    consentUpdatedAt: timestamp('consent_updated_at', { withTimezone: true }),
    loyaltyPointsBalance: integer('loyalty_points_balance').notNull().default(0),
    notes: text('notes'),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('customers_phone_idx').on(table.phone),
    uniqueIndex('customers_email_unique_idx').on(table.email),
  ],
);

export const customerSessions = pgTable(
  'customer_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('customer_sessions_customer_idx').on(table.customerId)],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sku: text('sku').notNull().unique(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    category: text('category').notNull(), // 'spectacle_frames' | 'sunglasses' | 'contact_lenses'
    brand: text('brand').notNull(),
    description: text('description').notNull().default(''),
    frameType: text('frame_type'),
    designModel: text('design_model'),
    featured: boolean('featured').notNull().default(false),
    isNewDesign: boolean('is_new_design').notNull().default(false),
    basePricePaise: integer('base_price_paise').notNull().default(0),
    discountPaise: integer('discount_paise').notNull().default(0),
    discountLabel: text('discount_label'),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(2),
    availabilityOverride: text('availability_override').notNull().default('auto'), // 'auto' | 'contact_to_order' | 'out_of_stock'
    requiresConfirmation: boolean('requires_confirmation').notNull().default(true),
    archived: boolean('archived').notNull().default(false),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('products_category_idx').on(table.category),
    index('products_brand_idx').on(table.brand),
    index('products_design_idx').on(table.designModel),
  ],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull().unique(),
    color: text('color').notNull().default('Standard'),
    size: text('size').notNull().default('Standard'),
    variantLabel: text('variant_label'),
    priceOverridePaise: integer('price_override_paise'),
    discountOverridePaise: integer('discount_override_paise'),
    stockQty: integer('stock_qty').notNull().default(0),
    reservedQty: integer('reserved_qty').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(2),
    availabilityOverride: text('availability_override').notNull().default('auto'),
    active: boolean('active').notNull().default(true),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('product_variants_product_idx').on(table.productId),
    index('product_variants_size_idx').on(table.size),
    index('product_variants_color_idx').on(table.color),
  ],
);

export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    blobKey: text('blob_key').notNull().unique(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    altText: text('alt_text').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    uploadedByStaffId: uuid('uploaded_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('product_images_product_idx').on(table.productId)],
);

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    movementType: text('movement_type').notNull(),
    qtyDelta: integer('qty_delta').notNull(),
    prevQty: integer('prev_qty').notNull(),
    newQty: integer('new_qty').notNull(),
    reason: text('reason').notNull(),
    orderId: uuid('order_id'),
    staffUserId: uuid('staff_user_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('inventory_movements_variant_idx').on(table.variantId),
    index('inventory_movements_product_idx').on(table.productId),
    index('inventory_movements_created_idx').on(table.createdAt),
  ],
);

export const promotions = pgTable('promotions', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  badgeText: text('badge_text'),
  discountType: text('discount_type').notNull().default('none'), // 'none' | 'percent' | 'fixed'
  discountValue: integer('discount_value').notNull().default(0),
  terms: text('terms'),
  startsAt: timestamp('starts_at', { withTimezone: true }),
  endsAt: timestamp('ends_at', { withTimezone: true }),
  active: boolean('active').notNull().default(false),
  ownerConfirmed: boolean('owner_confirmed').notNull().default(false),
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    lookupTokenHash: text('lookup_token_hash').notNull(),
    source: text('source').notNull().default('website'), // 'website' | 'in_store' | 'phone'
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    customerEmail: text('customer_email'),
    billingAddress: jsonb('billing_address').$type<AddressInfo | null>(),
    deliveryAddress: jsonb('delivery_address').$type<AddressInfo | null>(),
    fulfilmentType: text('fulfilment_type').notNull().default('pickup'), // 'pickup' | 'delivery'
    deliveryZoneName: text('delivery_zone_name'),
    deliveryInstructions: text('delivery_instructions'),
    orderDate: timestamp('order_date', { withTimezone: true }).defaultNow().notNull(),
    billingDate: timestamp('billing_date', { withTimezone: true }),
    status: text('status').notNull().default('Received'),
    shopConfirmed: boolean('shop_confirmed').notNull().default(false),
    subtotalPaise: integer('subtotal_paise').notNull().default(0),
    discountPaise: integer('discount_paise').notNull().default(0),
    deliveryFeePaise: integer('delivery_fee_paise').notNull().default(0),
    taxLabel: text('tax_label'),
    taxRateBps: integer('tax_rate_bps').notNull().default(0),
    taxInclusive: boolean('tax_inclusive').notNull().default(false),
    taxPaise: integer('tax_paise').notNull().default(0),
    loyaltyPointsRedeemed: integer('loyalty_points_redeemed').notNull().default(0),
    loyaltyDiscountPaise: integer('loyalty_discount_paise').notNull().default(0),
    totalPaise: integer('total_paise').notNull().default(0),
    paidPaise: integer('paid_paise').notNull().default(0),
    paymentStatus: text('payment_status').notNull().default('pending'),
    paymentMethod: text('payment_method'),
    customerNotes: text('customer_notes'),
    internalStaffNotes: text('internal_staff_notes'),
    currentInvoiceNumber: text('current_invoice_number'),
    currentInvoiceVersion: integer('current_invoice_version').notNull().default(0),
    invoiceFinalized: boolean('invoice_finalized').notNull().default(false),
    isSample: boolean('is_sample').notNull().default(false),
    createdByStaffId: uuid('created_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    updatedByStaffId: uuid('updated_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('orders_status_idx').on(table.status),
    index('orders_order_date_idx').on(table.orderDate),
    index('orders_customer_idx').on(table.customerId),
    index('orders_phone_idx').on(table.customerPhone),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    sku: text('sku').notNull(),
    productName: text('product_name').notNull(),
    variantLabel: text('variant_label').notNull().default('Standard'),
    quantity: integer('quantity').notNull().default(1),
    originalUnitPricePaise: integer('original_unit_price_paise').notNull(),
    unitPricePaise: integer('unit_price_paise').notNull(),
    lineDiscountPaise: integer('line_discount_paise').notNull().default(0),
    lineTotalPaise: integer('line_total_paise').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)],
);

export const invoiceVersions = pgTable(
  'invoice_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    invoiceNumber: text('invoice_number').notNull(),
    version: integer('version').notNull(),
    isCurrent: boolean('is_current').notNull().default(true),
    billingDate: timestamp('billing_date', { withTimezone: true }).notNull(),
    orderDate: timestamp('order_date', { withTimezone: true }).notNull(),
    reasonForChange: text('reason_for_change'),
    snapshot: jsonb('snapshot').$type<InvoiceSnapshot>().notNull(),
    createdByStaffId: uuid('created_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('invoice_versions_order_version_idx').on(table.orderId, table.version),
    index('invoice_versions_number_idx').on(table.invoiceNumber),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    amountPaise: integer('amount_paise').notNull(),
    method: text('method').notNull(), // 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online'
    status: text('status').notNull().default('confirmed'), // 'pending' | 'confirmed' | 'failed' | 'refunded'
    reference: text('reference'),
    provider: text('provider'),
    providerPaymentId: text('provider_payment_id'),
    verifiedServerSide: boolean('verified_server_side').notNull().default(false),
    paidAt: timestamp('paid_at', { withTimezone: true }).defaultNow().notNull(),
    notes: text('notes'),
    recordedByStaffId: uuid('recorded_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('payments_order_idx').on(table.orderId)],
);

export const deliveries = pgTable('deliveries', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .unique()
    .references(() => orders.id, { onDelete: 'cascade' }),
  method: text('method').notNull().default('pickup'),
  status: text('status').notNull().default('pending_confirmation'),
  zoneName: text('zone_name'),
  address: jsonb('address').$type<AddressInfo | null>(),
  feePaise: integer('fee_paise').notNull().default(0),
  instructions: text('instructions'),
  scheduledDate: timestamp('scheduled_date', { withTimezone: true }),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  staffNotes: text('staff_notes'),
  updatedByStaffId: uuid('updated_by_staff_id').references(() => staffUsers.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const loyaltyLedger = pgTable(
  'loyalty_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    pointsDelta: integer('points_delta').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    type: text('type').notNull(), // 'earn' | 'redeem' | 'manual_adjustment' | 'reversal'
    description: text('description').notNull(),
    staffUserId: uuid('staff_user_id').references(() => staffUsers.id, { onDelete: 'set null' }),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('loyalty_ledger_customer_idx').on(table.customerId)],
);

export const enquiries = pgTable(
  'enquiries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    topic: text('topic').notNull().default('general'),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    message: text('message').notNull(),
    promoOptIn: boolean('promo_opt_in').notNull().default(false),
    status: text('status').notNull().default('new'), // 'new' | 'contacted' | 'resolved' | 'archived'
    staffNotes: text('staff_notes'),
    isSample: boolean('is_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('enquiries_status_idx').on(table.status)],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    action: text('action').notNull(),
    summary: text('summary').notNull(),
    previousValues: jsonb('previous_values'),
    newValues: jsonb('new_values'),
    actorType: text('actor_type').notNull().default('staff'), // 'staff' | 'customer' | 'system'
    actorId: text('actor_id'),
    actorName: text('actor_name'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_events_entity_idx').on(table.entityType, table.entityId),
    index('audit_events_created_idx').on(table.createdAt),
  ],
);
