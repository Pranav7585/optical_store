export const BUSINESS_DEFAULTS = {
  name: 'Khatter Optical',
  location: 'Chaheru Khusropur Link Road, Kapurthala, Punjab 144411, India',
  currency: 'INR',
  serviceName: 'Computerized eye testing',
  brands: ['Local frames', 'Ray-Ban', 'John Jacobs', 'Fastrack', 'Titan'] as const,
  categories: [
    { value: 'spectacle_frames', label: 'Spectacle Frames' },
    { value: 'sunglasses', label: 'Sunglasses' },
    { value: 'contact_lenses', label: 'Contact Lenses' },
  ] as const,
} as const;

export const ORDER_STATUSES = [
  'Received',
  'Confirmed',
  'Preparing',
  'Ready for delivery',
  'Out for delivery',
  'Completed',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'partially_paid', 'paid', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DELIVERY_STATUSES = [
  'pending_confirmation',
  'scheduled',
  'packed',
  'out_for_delivery',
  'delivered',
  'failed',
  'cancelled',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const PUBLIC_AVAILABILITY = ['Available', 'Out of stock', 'Contact the shop to order'] as const;
export type PublicAvailability = (typeof PUBLIC_AVAILABILITY)[number];

export const INVENTORY_MOVEMENT_TYPES = [
  'arrival',
  'sale',
  'return',
  'reservation',
  'release_reservation',
  'manual_adjustment',
] as const;
export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number];

export const DEFAULT_CONFIRMATION_NOTICE =
  'Please wait for staff confirmation of product availability, final price, and delivery details before making any payment or travelling to the store.';

export const DEFAULT_PRIVACY_NOTICE =
  'Khatter Optical collects only the contact, billing, and delivery information needed to fulfil orders, respond to enquiries, and send updates you choose to receive. Promotional WhatsApp messages are sent only with your explicit opt-in, and you may opt out at any time by contacting the shop or updating your account preferences. Prescription or health information is not collected through this website unless explicitly enabled by the store owner.';

export const DEFAULT_PAYMENT_METHODS = [
  { code: 'cash', label: 'Cash (In-store / On delivery)', enabled: true, instructions: 'Pay after staff confirms your order.' },
  { code: 'upi', label: 'UPI', enabled: true, instructions: 'UPI details will be shared by staff after confirming availability and final price.' },
  { code: 'card', label: 'Card (In-store)', enabled: true, instructions: 'Accepted at the shop counter.' },
  { code: 'bank_transfer', label: 'Bank Transfer', enabled: false, instructions: 'Owner to add bank transfer details before enabling.' },
] as const;

export const DEFAULT_WHATSAPP_TEMPLATES = {
  orderUpdate: 'Hello {{name}}, your Khatter Optical order {{orderNumber}} status is now: {{status}}. Total: {{total}}.',
  invoiceShare: 'Hello {{name}}, please find your Khatter Optical bill/receipt details for order {{orderNumber}} (Invoice {{invoiceNumber}}), dated {{billingDate}}. Total: {{total}}.',
  eyeCheckupReminder: 'Hello {{name}}, friendly reminder from Khatter Optical for your computerized eye check-up at Chaheru Khusropur Link Road, Kapurthala. Reply to confirm your visit.',
  loyaltyOffer: 'Hello {{name}}, you have {{points}} loyalty points with Khatter Optical. Contact us to check current redemption terms.',
  newDesignAlert: 'Hello {{name}}, Khatter Optical has added new eyewear designs. Browse our catalogue or visit us in Kapurthala.',
} as const;
