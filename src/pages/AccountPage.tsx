import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, Package, Award } from 'lucide-react';
import type { OrderDTO } from '../../shared/types';
import { formatDateTimeIN, formatINRStrict } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { useCustomerAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OpticalImage';

export function AccountPage() {
  const { customer, loading, refresh, logout } = useCustomerAuth();
  const { settings } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [promoOptIn, setPromoOptIn] = useState(false);
  const [orderUpdatesOptIn, setOrderUpdatesOptIn] = useState(true);
  const [eyeCheckupReminderOptIn, setEyeCheckupReminderOptIn] = useState(false);
  const [loyaltyOptIn, setLoyaltyOptIn] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!customer) return;
    setPromoOptIn(customer.promoOptIn);
    setOrderUpdatesOptIn(customer.orderUpdatesOptIn);
    setEyeCheckupReminderOptIn(customer.eyeCheckupReminderOptIn);
    setLoyaltyOptIn(customer.loyaltyOptIn);
    apiFetch<{ orders: OrderDTO[] }>('/api/orders/mine')
      .then((res) => setOrders(res.orders ?? []))
      .catch(() => setOrders([]));
  }, [customer]);

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">Loading account...</div>;
  }

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      if (mode === 'login') {
        await apiFetch('/api/auth/customer/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
      } else {
        await apiFetch('/api/auth/customer/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            phone,
            email,
            password,
            promoOptIn,
            orderUpdatesOptIn,
            eyeCheckupReminderOptIn,
            loyaltyOptIn,
          }),
        });
      }
      await refresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Authentication failed.');
    }
  };

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiFetch('/api/auth/customer/preferences', {
        method: 'PATCH',
        body: JSON.stringify({
          promoOptIn,
          orderUpdatesOptIn,
          eyeCheckupReminderOptIn,
          loyaltyOptIn,
        }),
      });
      await refresh();
      setMsg('Communication preferences saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not update preferences.');
    }
  };

  if (!customer) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-navy-900">Customer Account</h1>
          <p className="mt-1 text-xs text-slate-600">
            Accounts are optional—you can always check out as a guest. Sign in to view order history and manage WhatsApp consent preferences.
          </p>

          <div className="mt-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => { setMode('login'); setErr(''); }}
              className={`rounded-lg py-1.5 ${mode === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setErr(''); }}
              className={`rounded-lg py-1.5 ${mode === 'register' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}
            >
              Create Account
            </button>
          </div>

          {err && <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</div>}

          <form onSubmit={handleAuth} className="mt-4 space-y-3">
            {mode === 'register' && (
              <>
                <input required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Mobile / WhatsApp number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </>
            )}
            <input required type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input required type="password" minLength={mode === 'register' ? 8 : 1} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />

            {mode === 'register' && (
              <div className="space-y-1.5 pt-1 text-xs text-slate-600">
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={orderUpdatesOptIn} onChange={(e) => setOrderUpdatesOptIn(e.target.checked)} className="mt-0.5" />
                  <span>Send me order updates and receipts</span>
                </label>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={promoOptIn} onChange={(e) => setPromoOptIn(e.target.checked)} className="mt-0.5" />
                  <span>Opt in to promotional offers &amp; new designs (optional)</span>
                </label>
              </div>
            )}

            <button type="submit" className="w-full rounded-xl bg-navy-900 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy-900">Hello, {customer.name}</h1>
          <p className="text-sm text-slate-600">{customer.email} · {customer.phone}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>

      {settings.loyaltyEnabled && (
        <div className="flex items-center gap-4 rounded-2xl border border-blue-200 bg-accent-50 p-5">
          <Award className="h-8 w-8 text-accent-600" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-navy-800">Loyalty Points</div>
            <div className="text-2xl font-bold tabular-nums text-navy-900">{customer.loyaltyPointsBalance} pts</div>
            {settings.loyaltyTerms && <div className="text-xs text-slate-600">{settings.loyaltyTerms}</div>}
          </div>
        </div>
      )}

      {/* Orders */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-navy-800" />
          <h2 className="font-display text-xl font-bold text-navy-900">Your Orders</h2>
        </div>
        {orders.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">You have not placed any orders with this account yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-mono font-bold text-navy-900">{o.orderNumber}</div>
                  <div className="text-xs text-slate-500">{formatDateTimeIN(o.orderDate)} · {o.items.length} item(s)</div>
                </div>
                <div className="flex items-center gap-2">
                  <OrderStatusBadge status={o.status} />
                  <PaymentStatusBadge status={o.paymentStatus} />
                  <span className="ml-2 font-bold tabular-nums text-navy-900">{formatINRStrict(o.totalPaise)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Communication preferences */}
      <form onSubmit={handleSavePrefs} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-navy-900">Communication &amp; Consent Preferences</h2>
        {msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{msg}</div>}
        {err && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</div>}
        <div className="space-y-2.5 text-sm text-slate-700">
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={orderUpdatesOptIn} onChange={(e) => setOrderUpdatesOptIn(e.target.checked)} />
            Order updates and bills/receipts
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={promoOptIn} onChange={(e) => setPromoOptIn(e.target.checked)} />
            Promotional offers &amp; new designs (uncheck anytime to opt out)
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={eyeCheckupReminderOptIn} onChange={(e) => setEyeCheckupReminderOptIn(e.target.checked)} />
            Eye check-up reminders
          </label>
          <label className="flex items-center gap-2.5">
            <input type="checkbox" checked={loyaltyOptIn} onChange={(e) => setLoyaltyOptIn(e.target.checked)} />
            Loyalty balance &amp; reward notifications
          </label>
        </div>
        <button type="submit" className="rounded-xl bg-navy-900 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800">
          Save Preferences
        </button>
      </form>
    </div>
  );
}
