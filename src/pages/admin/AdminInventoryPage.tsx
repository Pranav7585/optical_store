import { useEffect, useState } from 'react';
import type { InventoryMovementDTO } from '../../../shared/types';
import { formatDateTimeIN, movementTypeLabel } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';
import { SampleBadge } from '../../components/OpticalImage';

export function AdminInventoryPage() {
  const [movements, setMovements] = useState<InventoryMovementDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ movements: InventoryMovementDTO[] }>('/api/admin-products/movements?limit=200')
      .then((res) => setMovements(res.movements ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout
      title="Inventory Movement History"
      subtitle="Permanent record of stock arrivals, sales, returns, reservations, and manual adjustments"
    >
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading history...</div>
        ) : movements.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No inventory movements recorded yet. Add stock or click any variant on the Products page to record a movement.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Product / Variant</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">Before → After</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-xs tabular-nums text-slate-600">{formatDateTimeIN(m.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5 font-medium text-slate-900">
                        {m.productName}
                        {m.isSample && <SampleBadge />}
                      </div>
                      <div className="text-xs text-slate-500">
                        {m.variantLabel} · <span className="font-mono">{m.variantSku}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-navy-800">{movementTypeLabel(m.movementType)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold tabular-nums ${m.qtyDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {m.qtyDelta >= 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs tabular-nums text-slate-600">
                      {m.prevQty} → {m.newQty}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">{m.reason}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{m.staffUserName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
