import { eq } from 'drizzle-orm';
import {
  BUSINESS_DEFAULTS,
  DEFAULT_CONFIRMATION_NOTICE,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRIVACY_NOTICE,
  DEFAULT_WHATSAPP_TEMPLATES,
} from '../../../shared/constants';
import type { AdminStoreSettings, PublicStoreSettings } from '../../../shared/types';
import { getDb, schema } from './db';

export function isWhatsappApiConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export function isOnlinePaymentConfigured(): boolean {
  return Boolean(
    process.env.ONLINE_PAYMENT_PROVIDER &&
      process.env.ONLINE_PAYMENT_KEY_ID &&
      process.env.ONLINE_PAYMENT_KEY_SECRET,
  );
}

export async function ensureStoreSettings(): Promise<typeof schema.storeSettings.$inferSelect> {
  const db = getDb();
  const existing = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  if (existing[0]) return existing[0];

  await db
    .insert(schema.storeSettings)
    .values({
      id: 1,
      businessName: BUSINESS_DEFAULTS.name,
      location: BUSINESS_DEFAULTS.location,
      currency: BUSINESS_DEFAULTS.currency,
      phone: null,
      whatsappNumber: null,
      email: null,
      instagramUrl: null,
      facebookUrl: null,
      openingHours: [],
      openingHoursConfirmed: false,
      eyeTestingDescription:
        'In-store computerized eye testing is available at Khatter Optical, Chaheru Khusropur Link Road, Kapurthala. Contact the shop to confirm timings before visiting.',
      freeEyeCheckupEnabled: false,
      freeEyeCheckupTerms: null,
      confirmationNotice: DEFAULT_CONFIRMATION_NOTICE,
      taxEnabled: false,
      taxLabel: 'GST',
      taxRateBps: 0,
      taxInclusive: false,
      gstNumber: null,
      invoicePrefix: 'KO-INV',
      orderPrefix: 'KO',
      nextInvoiceSeq: 1,
      nextOrderSeq: 1,
      acceptedPaymentMethods: DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })),
      onlinePaymentsEnabled: false,
      deliveryRules: {
        enabled: false,
        instructions:
          'Delivery availability, charges, and expected timing are confirmed by Khatter Optical staff after you submit your order.',
        freeAbovePaise: null,
        defaultFeePaise: 0,
        zones: [],
      },
      loyaltyEnabled: false,
      loyaltyEarnRatePaisePerPoint: 10000,
      loyaltyPointValuePaise: 100,
      loyaltyTerms: null,
      prescriptionFeatureEnabled: false,
      privacyNotice: DEFAULT_PRIVACY_NOTICE,
      whatsappTemplates: { ...DEFAULT_WHATSAPP_TEMPLATES },
    })
    .onConflictDoNothing();

  const [row] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  return row;
}

export function toPublicSettings(row: typeof schema.storeSettings.$inferSelect): PublicStoreSettings {
  return {
    businessName: row.businessName,
    location: row.location,
    currency: row.currency,
    phone: row.phone,
    whatsappNumber: row.whatsappNumber,
    whatsappApiConfigured: isWhatsappApiConfigured(),
    email: row.email,
    instagramUrl: row.instagramUrl,
    facebookUrl: row.facebookUrl,
    openingHours: row.openingHours ?? [],
    openingHoursConfirmed: row.openingHoursConfirmed,
    eyeTestingDescription: row.eyeTestingDescription,
    freeEyeCheckupEnabled: row.freeEyeCheckupEnabled,
    freeEyeCheckupTerms: row.freeEyeCheckupTerms,
    confirmationNotice: row.confirmationNotice,
    taxEnabled: row.taxEnabled,
    taxLabel: row.taxLabel,
    taxRateBps: row.taxRateBps,
    taxInclusive: row.taxInclusive,
    gstNumber: row.gstNumber,
    acceptedPaymentMethods: row.acceptedPaymentMethods ?? [],
    onlinePaymentsEnabled: row.onlinePaymentsEnabled,
    onlinePaymentConfigured: isOnlinePaymentConfigured(),
    deliveryRules: row.deliveryRules,
    loyaltyEnabled: row.loyaltyEnabled,
    loyaltyEarnRatePaisePerPoint: row.loyaltyEarnRatePaisePerPoint,
    loyaltyPointValuePaise: row.loyaltyPointValuePaise,
    loyaltyTerms: row.loyaltyTerms,
    prescriptionFeatureEnabled: row.prescriptionFeatureEnabled,
    privacyNotice: row.privacyNotice,
  };
}

export function toAdminSettings(row: typeof schema.storeSettings.$inferSelect): AdminStoreSettings {
  return {
    ...toPublicSettings(row),
    invoicePrefix: row.invoicePrefix,
    orderPrefix: row.orderPrefix,
    nextInvoiceSeq: row.nextInvoiceSeq,
    nextOrderSeq: row.nextOrderSeq,
    whatsappTemplates: row.whatsappTemplates,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
  };
}
