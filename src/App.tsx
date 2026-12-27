import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { CartProvider } from './context/CartContext';
import { CustomerAuthProvider, StaffAuthProvider, useStaffAuth } from './context/AuthContext';
import { StoreLayout } from './components/StoreLayout';

import { HomePage } from './pages/HomePage';
import { CataloguePage } from './pages/CataloguePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AccountPage } from './pages/AccountPage';
import { EyeTestingPage } from './pages/EyeTestingPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPage } from './pages/PrivacyPage';

// Lazy-load admin bundle so storefront customers load much less JS
const AdminAuthPage = lazy(() => import('./pages/admin/AdminAuthPage').then((m) => ({ default: m.AdminAuthPage })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })));
const AdminInventoryPage = lazy(() => import('./pages/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage })));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })));
const AdminDeliveriesPage = lazy(() => import('./pages/admin/AdminDeliveriesPage').then((m) => ({ default: m.AdminDeliveriesPage })));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage })));
const AdminPromotionsPage = lazy(() => import('./pages/admin/AdminPromotionsPage').then((m) => ({ default: m.AdminPromotionsPage })));
const AdminEnquiriesPage = lazy(() => import('./pages/admin/AdminEnquiriesPage').then((m) => ({ default: m.AdminEnquiriesPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const AdminAuditPage = lazy(() => import('./pages/admin/AdminAuditPage').then((m) => ({ default: m.AdminAuditPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })));

function AdminFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-600">
      Loading admin panel...
    </div>
  );
}

function StoreRoute({ children }: { children: ReactNode }) {
  return <StoreLayout>{children}</StoreLayout>;
}

function RequireStaff({ children }: { children: ReactNode }) {
  const { staff, needsSetup, loading } = useStaffAuth();
  if (loading) return <AdminFallback />;
  if (needsSetup) return <Navigate to="/admin/setup" replace />;
  if (!staff) return <Navigate to="/admin/login" replace />;
  return <Suspense fallback={<AdminFallback />}>{children}</Suspense>;
}

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <CustomerAuthProvider>
          <StaffAuthProvider>
            <CartProvider>
              <Routes>
                {/* Public Customer Storefront */}
                <Route path="/" element={<StoreRoute><HomePage /></StoreRoute>} />
                <Route path="/catalogue" element={<StoreRoute><CataloguePage /></StoreRoute>} />
                <Route path="/product/:slug" element={<StoreRoute><ProductDetailPage /></StoreRoute>} />
                <Route path="/cart" element={<StoreRoute><CartPage /></StoreRoute>} />
                <Route path="/checkout" element={<StoreRoute><CheckoutPage /></StoreRoute>} />
                <Route path="/track-order" element={<StoreRoute><TrackOrderPage /></StoreRoute>} />
                <Route path="/account" element={<StoreRoute><AccountPage /></StoreRoute>} />
                <Route path="/eye-testing" element={<StoreRoute><EyeTestingPage /></StoreRoute>} />
                <Route path="/contact" element={<StoreRoute><ContactPage /></StoreRoute>} />
                <Route path="/privacy" element={<StoreRoute><PrivacyPage /></StoreRoute>} />

                {/* Staff Admin Authentication */}
                <Route path="/admin/login" element={<Suspense fallback={<AdminFallback />}><AdminAuthPage /></Suspense>} />
                <Route path="/admin/setup" element={<Suspense fallback={<AdminFallback />}><AdminAuthPage forceSetup /></Suspense>} />

                {/* Protected Staff Admin Area */}
                <Route path="/admin" element={<RequireStaff><AdminDashboardPage /></RequireStaff>} />
                <Route path="/admin/orders" element={<RequireStaff><AdminOrdersPage /></RequireStaff>} />
                <Route path="/admin/products" element={<RequireStaff><AdminProductsPage /></RequireStaff>} />
                <Route path="/admin/inventory" element={<RequireStaff><AdminInventoryPage /></RequireStaff>} />
                <Route path="/admin/deliveries" element={<RequireStaff><AdminDeliveriesPage /></RequireStaff>} />
                <Route path="/admin/customers" element={<RequireStaff><AdminCustomersPage /></RequireStaff>} />
                <Route path="/admin/promotions" element={<RequireStaff><AdminPromotionsPage /></RequireStaff>} />
                <Route path="/admin/enquiries" element={<RequireStaff><AdminEnquiriesPage /></RequireStaff>} />
                <Route path="/admin/reports" element={<RequireStaff><AdminReportsPage /></RequireStaff>} />
                <Route path="/admin/audit" element={<RequireStaff><AdminAuditPage /></RequireStaff>} />
                <Route path="/admin/settings" element={<RequireStaff><AdminSettingsPage /></RequireStaff>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </CartProvider>
          </StaffAuthProvider>
        </CustomerAuthProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}

export default App;
