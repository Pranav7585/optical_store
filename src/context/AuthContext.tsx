import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { CustomerDTO, StaffUserDTO } from '../../shared/types';
import { apiFetch } from '../lib/api';

interface StaffAuthContextValue {
  staff: StaffUserDTO | null;
  needsSetup: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue>({
  staff: null,
  needsSetup: false,
  loading: false,
  refresh: async () => {},
  logout: async () => {},
});

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');
  const [staff, setStaff] = useState<StaffUserDTO | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(isAdminRoute);
  const [checkedOnce, setCheckedOnce] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ staff: StaffUserDTO | null; needsSetup: boolean }>('/api/auth/staff/me');
      setStaff(res.staff);
      setNeedsSetup(Boolean(res.needsSetup));
      setCheckedOnce(true);
    } catch {
      setStaff(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/staff/logout', { method: 'POST' });
    } finally {
      setStaff(null);
    }
  }, []);

  useEffect(() => {
    // Only check staff session when actually visiting /admin/* routes (faster storefront!)
    if (isAdminRoute && !checkedOnce) {
      void refresh();
    }
  }, [isAdminRoute, checkedOnce, refresh]);

  return (
    <StaffAuthContext.Provider value={{ staff, needsSetup, loading, refresh, logout }}>
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth() {
  return useContext(StaffAuthContext);
}

interface CustomerAuthContextValue {
  customer: CustomerDTO | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue>({
  customer: null,
  loading: true,
  refresh: async () => {},
  logout: async () => {},
});

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ customer: CustomerDTO | null }>('/api/auth/customer/me');
      setCustomer(res.customer);
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/customer/logout', { method: 'POST' });
    } finally {
      setCustomer(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, refresh, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
