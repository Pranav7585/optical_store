import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  BUSINESS_DEFAULTS,
  DEFAULT_CONFIRMATION_NOTICE,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRIVACY_NOTICE,
} from '../../shared/constants';
import type { PublicStoreSettings } from '../../shared/types';
import { apiFetch } from '../lib/api';

const FALLBACK_SETTINGS: PublicStoreSettings = {
  businessName: BUSINESS_DEFAULTS.name,
  location: BUSINESS_DEFAULTS.location,
  currency: BUSINESS_DEFAULTS.currency,
  phone: null,
  whatsappNumber: null,
  whatsappApiConfigured: false,
  email: null,
  instagramUrl: null,
  facebookUrl: null,
  openingHours: [],
  openingHoursConfirmed: false,
  eyeTestingDescription:
    'In-store computerized eye testing is available at Khatter Optical, Chaheru Khusropur Link Road, Kapurthala. Contact the shop for timings and availability.',
  freeEyeCheckupEnabled: false,
  freeEyeCheckupTerms: null,
  confirmationNotice: DEFAULT_CONFIRMATION_NOTICE,
  taxEnabled: false,
  taxLabel: 'GST',
  taxRateBps: 0,
  taxInclusive: false,
  gstNumber: null,
  acceptedPaymentMethods: DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })),
  onlinePaymentsEnabled: false,
  onlinePaymentConfigured: false,
  deliveryRules: {
    enabled: false,
    instructions: 'Delivery availability and charges are confirmed by the shop after you place an order.',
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
};

interface StoreContextValue {
  settings: PublicStoreSettings;
  loading: boolean;
  dbUnavailable: boolean;
  refresh: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue>({
  settings: FALLBACK_SETTINGS,
  loading: true,
  dbUnavailable: false,
  refresh: async () => {},
});

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PublicStoreSettings>(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [dbUnavailable, setDbUnavailable] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ settings: PublicStoreSettings }>('/api/store');
      if (res?.settings) {
        setSettings(res.settings);
        setDbUnavailable(false);
      }
    } catch {
      setDbUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <StoreContext.Provider value={{ settings, loading, dbUnavailable, refresh }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
