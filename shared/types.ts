import type {
  DeliveryStatus,
  InventoryMovementType,
  OrderStatus,
  PaymentStatus,
  PublicAvailability,
} from './constants';

export type {
  DeliveryStatus,
  InventoryMovementType,
  OrderStatus,
  PaymentStatus,
  PublicAvailability,
};

export type ProductCategory = 'spectacle_frames' | 'sunglasses' | 'contact_lenses';
export type AvailabilityOverride = 'auto' | 'contact_to_order' | 'out_of_stock';
export type StaffRole = 'owner' | 'staff';

export interface StaffPermissions {
  canEditOrders: boolean;
  canEditPrices: boolean;
  canEditDates: boolean;
  canManageProducts: boolean;
  canAdjustInventory: boolean;
  canViewReports: boolean;
  canManageCustomers: boolean;
  canManageSettings: boolean;
}

export interface OpeningHourEntry {
  day: string;
  hours: string;
  closed: boolean;
}

export interface PaymentMethodConfig {
  code: string;
  label: string;
  enabled: boolean;
  instructions: string;
}

export interface DeliveryZoneConfig {
  id: string;
  name: string;
  pincodes: string;
  feePaise: number;
  etaText: string;
  active: boolean;
}

export interface DeliveryRulesConfig {
  enabled: boolean;
  instructions: string;
  freeAbovePaise: number | null;
  defaultFeePaise: number;
  zones: DeliveryZoneConfig[];
}

export interface WhatsappTemplatesConfig {
  orderUpdate: string;
  invoiceShare: string;
  eyeCheckupReminder: string;
  loyaltyOffer: string;
  newDesignAlert: string;
}

export interface AddressInfo {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
}

export interface PublicStoreSettings {
  businessName: string;
  location: string;
  currency: string;
  phone: string | null;
  whatsappNumber: string | null;
  whatsappApiConfigured: boolean;
  email: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  openingHours: OpeningHourEntry[];
  openingHoursConfirmed: boolean;
  eyeTestingDescription: string;
  freeEyeCheckupEnabled: boolean;
  freeEyeCheckupTerms: string | null;
  confirmationNotice: string;
  taxEnabled: boolean;
  taxLabel: string;
  taxRateBps: number;
  taxInclusive: boolean;
  gstNumber: string | null;
  acceptedPaymentMethods: PaymentMethodConfig[];
  onlinePaymentsEnabled: boolean;
  onlinePaymentConfigured: boolean;
  deliveryRules: DeliveryRulesConfig;
  loyaltyEnabled: boolean;
  loyaltyEarnRatePaisePerPoint: number;
  loyaltyPointValuePaise: number;
  loyaltyTerms: string | null;
  prescriptionFeatureEnabled: boolean;
  privacyNotice: string;
}

export interface AdminStoreSettings extends PublicStoreSettings {
  invoicePrefix: string;
  orderPrefix: string;
  nextInvoiceSeq: number;
  nextOrderSeq: number;
  whatsappTemplates: WhatsappTemplatesConfig;
  updatedAt: string | null;
}

export interface ProductImageDTO {
  id: string;
  url: string;
  altText: string;
  variantId: string | null;
  sortOrder: number;
}

export interface PublicVariantDTO {
  id: string;
  sku: string;
  color: string;
  size: string;
  variantLabel: string | null;
  pricePaise: number;
  originalPricePaise: number;
  discountPaise: number;
  availability: PublicAvailability;
  active: boolean;
}

export interface PublicProductDTO {
  id: string;
  sku: string;
  slug: string;
  name: string;
  category: ProductCategory;
  brand: string;
  description: string;
  frameType: string | null;
  designModel: string | null;
  featured: boolean;
  isNewDesign: boolean;
  basePricePaise: number;
  discountPaise: number;
  effectivePricePaise: number;
  discountLabel: string | null;
  requiresConfirmation: boolean;
  availability: PublicAvailability;
  isSample: boolean;
  images: ProductImageDTO[];
  variants: PublicVariantDTO[];
}

export interface AdminVariantDTO extends PublicVariantDTO {
  priceOverridePaise: number | null;
  discountOverridePaise: number | null;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  lowStockThreshold: number;
  availabilityOverride: AvailabilityOverride;
  isSample: boolean;
}

export interface AdminProductDTO {
  id: string;
  sku: string;
  slug: string;
  name: string;
  category: ProductCategory;
  brand: string;
  description: string;
  frameType: string | null;
  designModel: string | null;
  featured: boolean;
  isNewDesign: boolean;
  basePricePaise: number;
  discountPaise: number;
  discountLabel: string | null;
  lowStockThreshold: number;
  availabilityOverride: AvailabilityOverride;
  requiresConfirmation: boolean;
  archived: boolean;
  isSample: boolean;
  availability: PublicAvailability;
  totalStockQty: number;
  totalReservedQty: number;
  images: ProductImageDTO[];
  variants: AdminVariantDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PromotionDTO {
  id: string;
  title: string;
  description: string;
  badgeText: string | null;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  terms: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  ownerConfirmed: boolean;
  isSample: boolean;
}

export interface StaffUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: StaffRole;
  permissions: StaffPermissions;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  defaultAddress: AddressInfo | null;
  promoOptIn: boolean;
  orderUpdatesOptIn: boolean;
  eyeCheckupReminderOptIn: boolean;
  loyaltyOptIn: boolean;
  consentUpdatedAt: string | null;
  loyaltyPointsBalance: number;
  hasAccount: boolean;
  notes?: string | null;
  isSample?: boolean;
  createdAt?: string;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  variantId: string | null;
  sku: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  originalUnitPricePaise: number;
  unitPricePaise: number;
  lineDiscountPaise: number;
  lineTotalPaise: number;
}

export interface PaymentDTO {
  id: string;
  orderId: string;
  amountPaise: number;
  method: string;
  status: string;
  reference: string | null;
  provider: string | null;
  verifiedServerSide: boolean;
  paidAt: string;
  notes: string | null;
  createdAt: string;
}

export interface DeliveryDTO {
  id: string;
  orderId: string;
  method: 'pickup' | 'delivery';
  status: DeliveryStatus;
  zoneName: string | null;
  address: AddressInfo | null;
  feePaise: number;
  instructions: string | null;
  scheduledDate: string | null;
  deliveredAt: string | null;
  staffNotes: string | null;
}

export interface InvoiceSnapshot {
  invoiceNumber: string;
  version: number;
  orderNumber: string;
  orderDate: string;
  billingDate: string;
  reasonForChange: string | null;
  shop: {
    name: string;
    location: string;
    phone: string | null;
    email: string | null;
    gstNumber: string | null;
  };
  customer: {
    name: string;
    phone: string;
    email: string | null;
    billingAddress: AddressInfo | null;
    deliveryAddress: AddressInfo | null;
  };
  fulfilmentType: 'pickup' | 'delivery';
  items: Array<{
    sku: string;
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPricePaise: number;
    lineDiscountPaise: number;
    lineTotalPaise: number;
  }>;
  totals: {
    subtotalPaise: number;
    discountPaise: number;
    deliveryFeePaise: number;
    taxLabel: string | null;
    taxRateBps: number;
    taxInclusive: boolean;
    taxPaise: number;
    loyaltyPointsRedeemed: number;
    loyaltyDiscountPaise: number;
    totalPaise: number;
    paidPaise: number;
  };
  payments: Array<{
    amountPaise: number;
    method: string;
    status: string;
    reference: string | null;
    paidAt: string;
  }>;
  isSample: boolean;
}

export interface InvoiceVersionDTO {
  id: string;
  orderId: string;
  invoiceNumber: string;
  version: number;
  isCurrent: boolean;
  billingDate: string;
  orderDate: string;
  reasonForChange: string | null;
  snapshot: InvoiceSnapshot;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  source: 'website' | 'in_store' | 'phone';
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  billingAddress: AddressInfo | null;
  deliveryAddress: AddressInfo | null;
  fulfilmentType: 'pickup' | 'delivery';
  deliveryZoneName: string | null;
  deliveryInstructions: string | null;
  orderDate: string;
  billingDate: string | null;
  status: OrderStatus;
  shopConfirmed: boolean;
  subtotalPaise: number;
  discountPaise: number;
  deliveryFeePaise: number;
  taxLabel: string | null;
  taxRateBps: number;
  taxInclusive: boolean;
  taxPaise: number;
  loyaltyPointsRedeemed: number;
  loyaltyDiscountPaise: number;
  totalPaise: number;
  paidPaise: number;
  paymentStatus: PaymentStatus;
  paymentMethod: string | null;
  customerNotes: string | null;
  internalStaffNotes?: string | null;
  currentInvoiceNumber: string | null;
  currentInvoiceVersion: number;
  invoiceFinalized: boolean;
  isSample: boolean;
  items: OrderItemDTO[];
  payments: PaymentDTO[];
  delivery: DeliveryDTO | null;
  invoiceVersions?: InvoiceVersionDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditEventDTO {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  previousValues: unknown;
  newValues: unknown;
  actorType: string;
  actorId: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface InventoryMovementDTO {
  id: string;
  productId: string;
  productName?: string;
  variantId: string;
  variantSku?: string;
  variantLabel?: string;
  movementType: InventoryMovementType;
  qtyDelta: number;
  prevQty: number;
  newQty: number;
  reason: string;
  orderId: string | null;
  staffUserName?: string | null;
  isSample: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  brand: string;
  variantLabel: string;
  unitPricePaise: number;
  imageUrl: string | null;
  quantity: number;
  availability: PublicAvailability;
}
