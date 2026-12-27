import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ShoppingCart, Glasses, MessageSquare, IndianRupee, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import type { OrderDTO } from '../../../shared/types';
import { formatDateTimeIN, formatINR } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { useStaffAuth } from '../../context/AuthContext';
import { AdminLayout } from '../../components/AdminLayout';
import { OrderStatusBadge, PaymentStatusBadge, SampleBadge } from '../../components/OpticalImage';

interface DashboardData {
  summary: {
    realOrdersCount: number;
    sampleOrdersCount: number;
    totalSalesPaise: number;
    totalCollectedPaise: number;
    todayOrdersCount: number;
    todaySalesPaise: number;
    pendingConfirmationCount: number;
    lowStockCount: number;
    newEnquiriesCount: number;
    activeProductsCount: number;
  };
  recentOrders: OrderDTO[];
  needsAttention: OrderDTO[];
  lowStockItems: Array<{
    variantId: string;
    productId: string;
    productName: string;
    brand: string;
    sku: string;
    color: string;
    size: string;
    stockQty: number;
    reservedQty: number;
    availableQty: number;
    lowStockThreshold: number;
    isSample: boolean;
  }>;
  enquiries: Array<{
    id: string;
    name: string;
    phone: string;
    topic: string;
    message: string;
    status: string;
    isSample: boolean;
    createdAt: string;
  }>;
}

export function AdminDashboardPage() {
  const { staff } = useStaffAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  const loadDashboard = () => {
    setLoading(true);
    apiFetch<DashboardData>('/api/admin-dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleImportCatalog = async () => {
    setImporting(true);
    setError('');
    setImportMsg('');
    try {
      const res = await apiFetch<{ createdProducts: number; uploadedImages: number }>(
        '/api/admin-settings/import-catalog',
        { method: 'POST' },
      );
      setImportMsg(`Imported ${res.createdProducts} product(s) and ${res.uploadedImages} photo(s) into Netlify Database & Blobs!`);
      loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catalog import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Live overview of Khatter Optical orders, inventory alerts, sales, and enquiries"
      actions={
        <Link
          to="/admin/orders?create=1"
          className="rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          + New In-Store Order
        </Link>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : error || !data ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>
      ) : (
        <div className="space-y-6">
          {importMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {importMsg}
            </div>
          )}

          {data.summary.activeProductsCount === 0 && staff?.role === 'owner' && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-blue-200 bg-gradient-to-r from-navy-900 to-navy-800 p-6 text-white sm:flex-row sm:items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  <Sparkles className="h-3.5 w-3.5" /> 1-Click Live Catalog Import
                </div>
                <h2 className="mt-1 font-display text-xl font-bold">Add Your 15 Eyewear Products &amp; 17 Photos</h2>
                <p className="mt-1 max-w-xl text-xs text-slate-200">
                  Loads all 15 Khatter Optical sunglasses &amp; optical frames (₹599–₹1,850) into Netlify Database and uploads all 17 photos directly into Netlify Blobs. Safe to run anytime (skips duplicates).
                </p>
              </div>
              <button
                type="button"
                onClick={handleImportCatalog}
                disabled={importing}
                className="shrink-0 rounded-xl bg-sky-400 px-5 py-3 text-sm font-bold text-navy-950 shadow hover:bg-sky-300 disabled:opacity-60"
              >
                {importing ? 'Importing Products & Photos...' : 'Import 15 Products Now'}
              </button>
            </div>
          )}

          {data.summary.sampleOrdersCount > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              Note: {data.summary.sampleOrdersCount} clearly-labelled sample order(s) exist in the database and are excluded from real sales totals below.
            </div>
          )}

          {/* KPI cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Real Sales Total</span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-navy-900">
                {formatINR(data.summary.totalSalesPaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.summary.realOrdersCount} order(s) · Collected: {formatINR(data.summary.totalCollectedPaise)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Pending Confirmation</span>
                <ShoppingCart className="h-4 w-4 text-accent-600" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-navy-900">
                {data.summary.pendingConfirmationCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Today: {data.summary.todayOrdersCount} order(s) ({formatINR(data.summary.todaySalesPaise)})
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Low-Stock Variants</span>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-navy-900">
                {data.summary.lowStockCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Across {data.summary.activeProductsCount} active product(s)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>New Enquiries</span>
                <MessageSquare className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-navy-900">
                {data.summary.newEnquiriesCount}
              </div>
              <Link to="/admin/enquiries" className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:underline">
                View enquiries <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Orders Needing Attention */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-navy-900">Orders Needing Attention</h2>
                <Link to="/admin/orders" className="text-xs font-medium text-accent-600 hover:underline">Manage all</Link>
              </div>
              {data.needsAttention.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No pending orders need attention right now.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {data.needsAttention.map((o) => (
                    <Link
                      key={o.id}
                      to={`/admin/orders?id=${o.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:bg-slate-50 rounded-lg px-2 -mx-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-navy-900">{o.orderNumber}</span>
                          {!o.shopConfirmed && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Needs confirmation
                            </span>
                          )}
                          {o.isSample && <SampleBadge />}
                        </div>
                        <div className="text-xs text-slate-500">
                          {o.customerName} · {o.customerPhone} · {formatDateTimeIN(o.orderDate)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <OrderStatusBadge status={o.status} />
                        <span className="font-semibold tabular-nums text-navy-900">{formatINR(o.totalPaise)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Low-Stock Alerts */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-navy-900">Low-Stock Alerts (Staff Only)</h2>
                <Link to="/admin/inventory" className="text-xs font-medium text-accent-600 hover:underline">Inventory log</Link>
              </div>
              {data.lowStockItems.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">All active variants are above threshold.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {data.lowStockItems.map((it) => (
                    <div key={it.variantId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate font-medium text-slate-900">
                          <Glasses className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{it.productName}</span>
                          {it.isSample && <SampleBadge />}
                        </div>
                        <div className="text-xs text-slate-500">
                          {it.color} / {it.size} · <span className="font-mono">{it.sku}</span>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        it.availableQty === 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                      }`}>
                        Qty: {it.availableQty}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Orders */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-navy-900">Recent Orders</h2>
            {data.recentOrders.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2 pr-3">Order #</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Source</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Payment</th>
                      <th className="py-2 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3">
                          <Link to={`/admin/orders?id=${o.id}`} className="font-mono font-semibold text-accent-600 hover:underline">
                            {o.orderNumber}
                          </Link>
                          {o.isSample && <SampleBadge className="ml-1.5" />}
                        </td>
                        <td className="py-2.5 px-3">{o.customerName}</td>
                        <td className="py-2.5 px-3 capitalize text-xs text-slate-600">{o.source.replace('_', ' ')}</td>
                        <td className="py-2.5 px-3"><OrderStatusBadge status={o.status} /></td>
                        <td className="py-2.5 px-3"><PaymentStatusBadge status={o.paymentStatus} /></td>
                        <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{formatINR(o.totalPaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
