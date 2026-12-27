import { z } from 'zod';
import {
  INVENTORY_MOVEMENT_TYPES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  DELIVERY_STATUSES,
} from '../../../shared/constants';

export const addressSchema = z
  .object({
    line1: z.string().trim().min(1).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(1).max(100),
    state: z.string().trim().min(1).max(100),
    pincode: z.string().trim().min(3).max(12),
    landmark: z.string().trim().max(200).optional(),
  })
  .nullable()
  .optional();

export const firstOwnerSetupSchema = z.object({
  setupKey: z.string().trim().min(1, 'Setup key is required'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(30).optional(),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().max(180),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  promoOptIn: z.boolean().optional().default(false),
  orderUpdatesOptIn: z.boolean().optional().default(true),
  eyeCheckupReminderOptIn: z.boolean().optional().default(false),
  loyaltyOptIn: z.boolean().optional().default(false),
});

export const customerPreferencesSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  defaultAddress: addressSchema,
  promoOptIn: z.boolean(),
  orderUpdatesOptIn: z.boolean(),
  eyeCheckupReminderOptIn: z.boolean(),
  loyaltyOptIn: z.boolean(),
});

export const enquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(25),
  email: z.string().trim().email().max(180).optional().or(z.literal('')),
  topic: z.enum(['general', 'eye_testing', 'product', 'order']).default('general'),
  productId: z.string().uuid().optional().nullable(),
  message: z.string().trim().min(5).max(1500),
  promoOptIn: z.boolean().optional().default(false),
});

export const checkoutOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(25),
  customerEmail: z.string().trim().email().max(180).optional().or(z.literal('')),
  fulfilmentType: z.enum(['pickup', 'delivery']),
  deliveryZoneId: z.string().trim().max(100).optional().nullable(),
  billingAddress: addressSchema,
  deliveryAddress: addressSchema,
  deliveryInstructions: z.string().trim().max(500).optional().nullable(),
  paymentMethod: z.string().trim().min(1).max(40).default('cash'),
  customerNotes: z.string().trim().max(1000).optional().nullable(),
  promoOptIn: z.boolean().optional().default(false),
  orderUpdatesOptIn: z.boolean().optional().default(true),
  eyeCheckupReminderOptIn: z.boolean().optional().default(false),
  loyaltyOptIn: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1, 'Cart is empty')
    .max(50),
});

export const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(1).max(60),
  color: z.string().trim().min(1).max(60),
  size: z.string().trim().min(1).max(60),
  variantLabel: z.string().trim().max(120).optional().nullable(),
  priceOverridePaise: z.number().int().min(0).nullable().optional(),
  discountOverridePaise: z.number().int().min(0).nullable().optional(),
  stockQty: z.number().int().min(0).max(100000).optional(),
  lowStockThreshold: z.number().int().min(0).max(1000).default(2),
  availabilityOverride: z.enum(['auto', 'contact_to_order', 'out_of_stock']).default('auto'),
  active: z.boolean().default(true),
});

export const productInputSchema = z.object({
  sku: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(160),
  category: z.enum(['spectacle_frames', 'sunglasses', 'contact_lenses']),
  brand: z.string().trim().min(1).max(80),
  description: z.string().trim().max(4000).default(''),
  frameType: z.string().trim().max(80).optional().nullable(),
  designModel: z.string().trim().max(100).optional().nullable(),
  featured: z.boolean().default(false),
  isNewDesign: z.boolean().default(false),
  basePricePaise: z.number().int().min(0).max(100000000),
  discountPaise: z.number().int().min(0).max(100000000).default(0),
  discountLabel: z.string().trim().max(80).optional().nullable(),
  lowStockThreshold: z.number().int().min(0).max(1000).default(2),
  availabilityOverride: z.enum(['auto', 'contact_to_order', 'out_of_stock']).default('auto'),
  requiresConfirmation: z.boolean().default(true),
  archived: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1).max(100),
});

export const inventoryAdjustmentSchema = z.object({
  variantId: z.string().uuid(),
  movementType: z.enum(INVENTORY_MOVEMENT_TYPES),
  qtyDelta: z.number().int().min(-10000).max(10000),
  reason: z.string().trim().min(2).max(300),
  orderId: z.string().uuid().optional().nullable(),
});

export const adminOrderCreateSchema = z.object({
  source: z.enum(['in_store', 'phone', 'website']).default('in_store'),
  customerId: z.string().uuid().optional().nullable(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(5).max(25),
  customerEmail: z.string().trim().email().max(180).optional().or(z.literal('')).nullable(),
  billingAddress: addressSchema,
  deliveryAddress: addressSchema,
  fulfilmentType: z.enum(['pickup', 'delivery']).default('pickup'),
  deliveryZoneName: z.string().trim().max(100).optional().nullable(),
  deliveryInstructions: z.string().trim().max(500).optional().nullable(),
  orderDate: z.string().datetime({ offset: true }).or(z.string().min(10)).optional(),
  billingDate: z.string().datetime({ offset: true }).or(z.string().min(10)).optional().nullable(),
  status: z.enum(ORDER_STATUSES).default('Received'),
  shopConfirmed: z.boolean().default(false),
  discountPaise: z.number().int().min(0).default(0),
  deliveryFeePaise: z.number().int().min(0).default(0),
  loyaltyPointsRedeemed: z.number().int().min(0).default(0),
  loyaltyDiscountPaise: z.number().int().min(0).default(0),
  paymentMethod: z.string().trim().max(40).optional().nullable(),
  internalStaffNotes: z.string().trim().max(2000).optional().nullable(),
  customerNotes: z.string().trim().max(1000).optional().nullable(),
  deductStock: z.boolean().default(false),
  items: z
    .array(
      z.object({
        productId: z.string().uuid().optional().nullable(),
        variantId: z.string().uuid().optional().nullable(),
        sku: z.string().trim().min(1).max(60),
        productName: z.string().trim().min(1).max(200),
        variantLabel: z.string().trim().max(120).default('Standard'),
        quantity: z.number().int().min(1).max(500),
        unitPricePaise: z.number().int().min(0).max(100000000),
        lineDiscountPaise: z.number().int().min(0).max(100000000).default(0),
      }),
    )
    .min(1),
});

export const adminOrderUpdateSchema = z.object({
  customerName: z.string().trim().min(2).max(120).optional(),
  customerPhone: z.string().trim().min(5).max(25).optional(),
  customerEmail: z.string().trim().email().max(180).optional().or(z.literal('')).nullable(),
  billingAddress: addressSchema,
  deliveryAddress: addressSchema,
  fulfilmentType: z.enum(['pickup', 'delivery']).optional(),
  deliveryZoneName: z.string().trim().max(100).optional().nullable(),
  deliveryInstructions: z.string().trim().max(500).optional().nullable(),
  orderDate: z.string().min(10).optional(),
  billingDate: z.string().min(10).nullable().optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  shopConfirmed: z.boolean().optional(),
  discountPaise: z.number().int().min(0).optional(),
  deliveryFeePaise: z.number().int().min(0).optional(),
  loyaltyPointsRedeemed: z.number().int().min(0).optional(),
  loyaltyDiscountPaise: z.number().int().min(0).optional(),
  taxEnabled: z.boolean().optional(),
  taxLabel: z.string().trim().max(40).optional().nullable(),
  taxRateBps: z.number().int().min(0).max(5000).optional(),
  taxInclusive: z.boolean().optional(),
  paymentMethod: z.string().trim().max(40).optional().nullable(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  internalStaffNotes: z.string().trim().max(2000).optional().nullable(),
  customerNotes: z.string().trim().max(1000).optional().nullable(),
  reasonForChange: z.string().trim().max(400).optional().nullable(),
  items: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        productId: z.string().uuid().optional().nullable(),
        variantId: z.string().uuid().optional().nullable(),
        sku: z.string().trim().min(1).max(60),
        productName: z.string().trim().min(1).max(200),
        variantLabel: z.string().trim().max(120).default('Standard'),
        quantity: z.number().int().min(1).max(500),
        unitPricePaise: z.number().int().min(0).max(100000000),
        lineDiscountPaise: z.number().int().min(0).max(100000000).default(0),
      }),
    )
    .optional(),
});

export const recordPaymentSchema = z.object({
  amountPaise: z.number().int().min(1).max(100000000),
  method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']),
  status: z.enum(['pending', 'confirmed', 'failed', 'refunded']).default('confirmed'),
  reference: z.string().trim().max(120).optional().nullable(),
  paidAt: z.string().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const deliveryUpdateSchema = z.object({
  status: z.enum(DELIVERY_STATUSES),
  zoneName: z.string().trim().max(100).optional().nullable(),
  instructions: z.string().trim().max(500).optional().nullable(),
  scheduledDate: z.string().nullable().optional(),
  staffNotes: z.string().trim().max(1000).optional().nullable(),
});

export const promotionSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().min(2).max(1000),
  badgeText: z.string().trim().max(40).optional().nullable(),
  discountType: z.enum(['none', 'percent', 'fixed']).default('none'),
  discountValue: z.number().int().min(0).max(10000000).default(0),
  terms: z.string().trim().max(1000).optional().nullable(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  active: z.boolean().default(false),
  ownerConfirmed: z.boolean().default(false),
});

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(25).optional().nullable(),
  role: z.enum(['owner', 'staff']).default('staff'),
  password: z.string().min(10).max(128),
  permissions: z
    .object({
      canEditOrders: z.boolean(),
      canEditPrices: z.boolean(),
      canEditDates: z.boolean(),
      canManageProducts: z.boolean(),
      canAdjustInventory: z.boolean(),
      canViewReports: z.boolean(),
      canManageCustomers: z.boolean(),
      canManageSettings: z.boolean(),
    })
    .optional(),
});

export const staffSelfCredentialsSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  name: z.string().trim().min(2).max(120).optional(),
  newEmail: z.string().trim().email('Please enter a valid email / user ID').max(180).optional(),
  newPassword: z.string().min(10, 'New password must be at least 10 characters').max(128).optional().or(z.literal('')),
});
