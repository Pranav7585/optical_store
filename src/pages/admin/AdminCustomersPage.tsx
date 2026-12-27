import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Search, Award, MessageCircle, X } from 'lucide-react';
import type { CustomerDTO } from '../../../shared/types';
import { buildWhatsappUrl, formatDateTimeIN, formatINR } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';
import { SampleBadge } from '../../components/OpticalImage';

interface CustomerRow extends CustomerDTO {
  orderCount: number;
  lifetimeSpentPaise: number;
}

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{
    customer: CustomerDTO;
    orders: Array<{ id: string; orderNumber: string; orderDate: string; status: string; paymentStatus: string; totalPaise: number }>;
    loyaltyLedger: Array<{ id: string; pointsDelta: number; balanceAfter: number; type: string; description: string; createdAt: string }>;
  } | null>(null);
  const [delta, setDelta] = useState('');
  const [desc, setDesc] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ customers: CustomerRow[] }>(`/api/admin-crm/customers?q=${encodeURIComponent(q)}`);
    setCustomers(res.customers ?? []);
    setLoading(false);
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCustomer = async (id: string) => {
    const res = await apiFetch<NonNullable<typeof selected>>(`/api/admin-crm/customers/${id}`);
    setSelected(res);
  };

  const handleAdjustLoyalty = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await apiFetch(`/api/admin-crm/customers/${selected.customer.id}/loyalty`, {
      method: 'POST',
      body: JSON.stringify({ pointsDelta: parseInt(delta, 10) || 0, description: desc }),
    });
    setDelta('');
    setDesc('');
    await openCustomer(selected.customer.id);
    await load();
  };

  return (
    <AdminLayout
      title="Customers & Loyalty"
      subtitle="Order history, consent preferences, loyalty points, and click-to-chat WhatsApp follow-ups"
    >
      <div className="mb-4 relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search customer name, phone, or email..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No customers yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Loyalty</th>
                  <th className="px-4 py-3">Consent</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                        {c.name}
                        {c.isSample && <SampleBadge />}
                      </div>
                      <div className="text-xs text-slate-500">{c.phone || '—'} · {c.email || 'Guest'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {c.orderCount} ({formatINR(c.lifetimeSpentPaise)})
                    </td>
                    <td className="px-4 py-3 text-xs font-bold tabular-nums text-accent-600">
                      {c.loyaltyPointsBalance} pts
                    </td>
                    <td className="px-4 py-3 text-[11px] space-x-1">
                      {c.promoOptIn ? (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">Promo Opt-in</span>
                      ) : (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">No promos</span>
                      )}
                      {c.eyeCheckupReminderOptIn && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">Eye reminder</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomer(c.id)}
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-navy-900 hover:bg-slate-50"
                      >
                        History &amp; Loyalty
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-900">{selected.customer.name}</h2>
                <p className="text-xs text-slate-500">{selected.customer.phone} · {selected.customer.email || 'No email'}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.customer.phone && (
              <div className="flex flex-wrap gap-2">
                {selected.customer.eyeCheckupReminderOptIn && (
                  <a
                    href={buildWhatsappUrl(selected.customer.phone, `Hello ${selected.customer.name}, friendly reminder from Khatter Optical for your computerized eye check-up.`) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Eye Check-up Reminder
                  </a>
                )}
                {selected.customer.promoOptIn && (
                  <a
                    href={buildWhatsappUrl(selected.customer.phone, `Hello ${selected.customer.name}, Khatter Optical has new eyewear designs available. Visit us at Chaheru Khusropur Link Road, Kapurthala.`) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> New Designs Update
                  </a>
                )}
                {!selected.customer.promoOptIn && (
                  <span className="text-xs text-slate-500">Customer has NOT opted in to promotional messages.</span>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900">
                  <Award className="h-4 w-4 text-accent-600" /> Loyalty Points: {selected.customer.loyaltyPointsBalance}
                </span>
              </div>
              <form onSubmit={handleAdjustLoyalty} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input required type="number" placeholder="+/- pts" value={delta} onChange={(e) => setDelta(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                <input required placeholder="Reason" value={desc} onChange={(e) => setDesc(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                <button type="submit" className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">Adjust</button>
              </form>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Order History</h3>
              {selected.orders.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No orders yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs">
                  {selected.orders.map((o) => (
                    <li key={o.id} className="flex justify-between py-2">
                      <span><strong className="font-mono">{o.orderNumber}</strong> · {formatDateTimeIN(o.orderDate)} · {o.status}</span>
                      <span className="font-bold tabular-nums">{formatINR(o.totalPaise)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
