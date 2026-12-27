import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, AlertCircle } from 'lucide-react';
import type { OrderDTO } from '../../shared/types';
import { deliveryStatusLabel, formatDateTimeIN, formatINRStrict } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OpticalImage';

export function TrackOrderPage() {
  const [params] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('order') ?? '');
  const [verification, setVerification] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderDTO | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ order: OrderDTO }>('/api/orders/lookup', {
        method: 'POST',
        body: JSON.stringify({ orderNumber, verification }),
      });
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-navy-900">Track Your Order</h1>
      <p className="mt-1 text-sm text-slate-600">
        Enter your order number along with your secret lookup code (or the phone number used on the order).
      </p>

      <form onSubmit={handleSubmit} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-700">Order Number *</label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. KO-2026-0001"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Lookup Code or Phone *</label>
            <input
              required
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              placeholder="8-char code or last 4+ digits"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
        >
          <Search className="h-4 w-4" />
          {loading ? 'Checking...' : 'Check Status'}
        </button>
      </form>

      {error && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order</div>
              <div className="font-mono text-xl font-bold text-navy-900">{order.orderNumber}</div>
              <div className="text-xs text-slate-500">Placed: {formatDateTimeIN(order.orderDate)}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>

          {!order.shopConfirmed && order.status !== 'Cancelled' && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>This order is pending confirmation by Khatter Optical staff for availability, final price, and delivery details.</p>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Items</h3>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {order.items.map((it) => (
                <li key={it.id} className="flex justify-between gap-3 py-2">
                  <div>
                    <div className="font-medium text-slate-900">{it.productName}</div>
                    <div className="text-xs text-slate-500">{it.variantLabel} × {it.quantity}</div>
                  </div>
                  <div className="font-medium tabular-nums">{formatINRStrict(it.lineTotalPaise)}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Fulfilment</div>
              <p className="mt-1 font-medium capitalize text-slate-900">
                {order.fulfilmentType === 'delivery' ? 'Local Delivery' : 'Store Pickup'}
              </p>
              {order.delivery && (
                <p className="text-xs text-slate-600">
                  Delivery Status: {deliveryStatusLabel(order.delivery.status)}
                </p>
              )}
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="text-base font-bold text-navy-900 tabular-nums">
                Total: {formatINRStrict(order.totalPaise)}
              </div>
              <div className="text-xs text-slate-600 tabular-nums">
                Paid: {formatINRStrict(order.paidPaise)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
