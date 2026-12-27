import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DELIVERY_STATUSES } from '../../../shared/constants';
import type { DeliveryStatus, OrderDTO } from '../../../shared/types';
import { deliveryStatusLabel, formatDateTimeIN, formatINR } from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';
import { SampleBadge } from '../../components/OpticalImage';

export function AdminDeliveriesPage() {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await apiFetch<{ orders: OrderDTO[] }>('/api/admin-orders');
    setOrders(res.orders ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (orderId: string, status: DeliveryStatus) => {
    await apiFetch(`/api/admin-orders/${orderId}/delivery`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <AdminLayout
      title="Deliveries & Pickups"
      subtitle="Track confirmation, packing, dispatch, and store pickups"
    >
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading deliveries...</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No delivery records yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method &amp; Zone</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Delivery Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link to={`/admin/orders?id=${o.id}`} className="font-mono font-bold text-accent-600 hover:underline">
                        {o.orderNumber}
                      </Link>
                      {o.isSample && <SampleBadge className="ml-1.5" />}
                      <div className="text-[11px] text-slate-500">{formatDateTimeIN(o.orderDate)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{o.customerName}</div>
                      <div className="text-xs text-slate-500">{o.customerPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold capitalize text-navy-900">{o.fulfilmentType}</div>
                      <div className="text-slate-500">{o.deliveryZoneName || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">{formatINR(o.deliveryFeePaise)}</td>
                    <td className="px-4 py-3">
                      <select
                        value={o.delivery?.status ?? 'pending_confirmation'}
                        onChange={(e) => updateStatus(o.id, e.target.value as DeliveryStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                      >
                        {DELIVERY_STATUSES.map((st) => (
                          <option key={st} value={st}>{deliveryStatusLabel(st)}</option>
                        ))}
                      </select>
                    </td>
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
