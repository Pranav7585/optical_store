import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Copy, ArrowRight } from 'lucide-react';
import type { OrderDTO } from '../../shared/types';
import { formatINR } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useCustomerAuth } from '../context/AuthContext';

export function CheckoutPage() {
  const { items, subtotalPaise, clearCart } = useCart();
  const { settings } = useStore();
  const { customer } = useCustomerAuth();

  const [customerName, setCustomerName] = useState(customer?.name ?? '');
  const [customerPhone, setCustomerPhone] = useState(customer?.phone ?? '');
  const [customerEmail, setCustomerEmail] = useState(customer?.email ?? '');
  const [fulfilmentType, setFulfilmentType] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryZoneId, setDeliveryZoneId] = useState('');
  const [line1, setLine1] = useState(customer?.defaultAddress?.line1 ?? '');
  const [line2, setLine2] = useState(customer?.defaultAddress?.line2 ?? '');
  const [city, setCity] = useState(customer?.defaultAddress?.city ?? 'Kapurthala');
  const [state, setState] = useState(customer?.defaultAddress?.state ?? 'Punjab');
  const [pincode, setPincode] = useState(customer?.defaultAddress?.pincode ?? '144411');
  const [landmark, setLandmark] = useState(customer?.defaultAddress?.landmark ?? '');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const enabledPaymentMethods = settings.acceptedPaymentMethods.filter((m) => m.enabled);
  const [paymentMethod, setPaymentMethod] = useState(enabledPaymentMethods[0]?.code ?? 'cash');
  const [customerNotes, setCustomerNotes] = useState('');

  // Consent checkboxes — promotional is opt-in (false by default!)
  const [orderUpdatesOptIn, setOrderUpdatesOptIn] = useState(customer?.orderUpdatesOptIn ?? true);
  const [promoOptIn, setPromoOptIn] = useState(customer?.promoOptIn ?? false);
  const [eyeCheckupReminderOptIn, setEyeCheckupReminderOptIn] = useState(customer?.eyeCheckupReminderOptIn ?? false);
  const [loyaltyOptIn, setLoyaltyOptIn] = useState(customer?.loyaltyOptIn ?? false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<{ order: OrderDTO; lookupCode: string; confirmationNotice: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (confirmed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="h-8 w-8 shrink-0" />
            <div>
              <h1 className="font-display text-2xl font-bold text-navy-900">Order Request Received</h1>
              <p className="text-sm text-slate-600">Awaiting Khatter Optical staff confirmation</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order Number</div>
              <div className="mt-1 font-mono text-lg font-bold text-navy-900">{confirmed.order.orderNumber}</div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Secret Lookup Code</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono text-lg font-bold text-accent-600">{confirmed.lookupCode}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(confirmed.lookupCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200"
                  title="Copy lookup code"
                >
                  <Copy className="h-4 w-4" />
                </button>
                {copied && <span className="text-xs text-emerald-600">Copied</span>}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-50 p-3.5 text-sm text-navy-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
            <p>{confirmed.confirmationNotice}</p>
          </div>

          <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Items Subtotal</span>
              <span className="tabular-nums font-medium">{formatINR(confirmed.order.subtotalPaise)}</span>
            </div>
            {confirmed.order.deliveryFeePaise > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Estimated Delivery Charge</span>
                <span className="tabular-nums font-medium">{formatINR(confirmed.order.deliveryFeePaise)}</span>
              </div>
            )}
            {confirmed.order.taxRateBps > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">{confirmed.order.taxLabel || 'Tax'}</span>
                <span className="tabular-nums font-medium">{formatINR(confirmed.order.taxPaise)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-900">
              <span>Server-Calculated Total</span>
              <span className="tabular-nums">{formatINR(confirmed.order.totalPaise)}</span>
            </div>
            <div className="text-xs text-slate-500">
              Payment Status: <span className="font-semibold uppercase">Pending</span> (no payment has been charged online).
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/track-order?order=${encodeURIComponent(confirmed.order.orderNumber)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Track Order <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/catalogue"
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-navy-900">Your cart is empty</h1>
        <Link to="/catalogue" className="mt-4 inline-block rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white">
          Browse Catalogue
        </Link>
      </div>
    );
  }

  const activeZones = settings.deliveryRules.zones.filter((z) => z.active);
  const selectedZone = activeZones.find((z) => z.id === deliveryZoneId);
  let estimatedDelivery = 0;
  if (fulfilmentType === 'delivery') {
    estimatedDelivery = selectedZone ? selectedZone.feePaise : settings.deliveryRules.defaultFeePaise ?? 0;
    if (settings.deliveryRules.freeAbovePaise !== null && subtotalPaise >= settings.deliveryRules.freeAbovePaise) {
      estimatedDelivery = 0;
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const address =
        fulfilmentType === 'delivery' || line1.trim()
          ? {
              line1: line1.trim(),
              line2: line2.trim() || undefined,
              city: city.trim(),
              state: state.trim(),
              pincode: pincode.trim(),
              landmark: landmark.trim() || undefined,
            }
          : null;

      const res = await apiFetch<{ order: OrderDTO; lookupCode: string; confirmationNotice: string }>(
        '/api/orders/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            customerName,
            customerPhone,
            customerEmail: customerEmail.trim(),
            fulfilmentType,
            deliveryZoneId: fulfilmentType === 'delivery' ? deliveryZoneId || null : null,
            billingAddress: address,
            deliveryAddress: fulfilmentType === 'delivery' ? address : null,
            deliveryInstructions: fulfilmentType === 'delivery' ? deliveryInstructions : null,
            paymentMethod,
            customerNotes,
            orderUpdatesOptIn,
            promoOptIn,
            eyeCheckupReminderOptIn,
            loyaltyOptIn,
            items: items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              quantity: i.quantity,
            })),
          }),
        },
      );
      setConfirmed(res);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-navy-900">Checkout</h1>
      <p className="mt-1 text-sm text-slate-600">
        {customer
          ? `Checking out as ${customer.name}.`
          : 'Continue as a guest below or sign in to an optional customer account.'}
      </p>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-50 p-3.5 text-sm text-navy-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
        <p>{settings.confirmationNotice}</p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Contact Details */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-navy-900">1. Contact Details</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Mobile / WhatsApp Number *</label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Email (optional)</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Fulfilment */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-navy-900">2. Pickup or Local Delivery</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                  fulfilmentType === 'pickup' ? 'border-navy-900 bg-accent-50/50' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="fulfilment"
                  checked={fulfilmentType === 'pickup'}
                  onChange={() => setFulfilmentType('pickup')}
                  className="mt-1"
                />
                <div>
                  <div className="font-semibold text-navy-900">Store Pickup</div>
                  <div className="text-xs text-slate-600">{settings.location}</div>
                </div>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                  fulfilmentType === 'delivery' ? 'border-navy-900 bg-accent-50/50' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="fulfilment"
                  checked={fulfilmentType === 'delivery'}
                  onChange={() => setFulfilmentType('delivery')}
                  className="mt-1"
                />
                <div>
                  <div className="font-semibold text-navy-900">Local Delivery</div>
                  <div className="text-xs text-slate-600">{settings.deliveryRules.instructions}</div>
                </div>
              </label>
            </div>

            {fulfilmentType === 'delivery' && (
              <div className="space-y-3 pt-2">
                {activeZones.length > 0 && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Delivery Area / Zone</label>
                    <select
                      value={deliveryZoneId}
                      onChange={(e) => setDeliveryZoneId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select area (or confirm with staff)</option>
                      {activeZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} — {formatINR(z.feePaise)} ({z.etaText})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold text-slate-700">Street Address *</label>
                  <input
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="House / Street / Locality"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="PIN Code"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Landmark (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Delivery instructions (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {/* Payment Preference */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-navy-900">3. Preferred Payment Method</h2>
            <p className="text-xs text-slate-600">
              No payment is charged now. Staff will confirm your order before you pay.
            </p>
            <div className="space-y-2">
              {enabledPaymentMethods.map((m) => (
                <label
                  key={m.code}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === m.code}
                    onChange={() => setPaymentMethod(m.code)}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-sm font-semibold text-navy-900">{m.label}</div>
                    <div className="text-xs text-slate-500">{m.instructions}</div>
                  </div>
                </label>
              ))}
              {!settings.onlinePaymentsEnabled && (
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  Online card/UPI gateway checkout is currently disabled until store merchant credentials are configured by the owner.
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Order Notes (optional)</label>
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Any questions or preferred callback time. Please do not submit medical/prescription details here."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Communication Consent */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-navy-900">4. Privacy &amp; Communication Consent</h2>
            <p className="text-xs text-slate-600">{settings.privacyNotice}</p>
            <div className="space-y-2 text-sm text-slate-700">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={orderUpdatesOptIn}
                  onChange={(e) => setOrderUpdatesOptIn(e.target.checked)}
                  className="mt-1"
                />
                <span>Receive order confirmation, status updates, and bills/receipts.</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={promoOptIn}
                  onChange={(e) => setPromoOptIn(e.target.checked)}
                  className="mt-1"
                />
                <span>Opt in to promotional offers &amp; new design WhatsApp updates (optional, opt out anytime).</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={eyeCheckupReminderOptIn}
                  onChange={(e) => setEyeCheckupReminderOptIn(e.target.checked)}
                  className="mt-1"
                />
                <span>Opt in to occasional computerized eye check-up reminders.</span>
              </label>
              {settings.loyaltyEnabled && (
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={loyaltyOptIn}
                    onChange={(e) => setLoyaltyOptIn(e.target.checked)}
                    className="mt-1"
                  />
                  <span>Opt in to Khatter Optical loyalty updates.</span>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Summary Sidebar */}
        <div className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-navy-900">Order Summary</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {items.map((i) => (
                <li key={i.variantId} className="flex justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{i.name}</div>
                    <div className="text-xs text-slate-500">
                      {i.variantLabel} × {i.quantity}
                    </div>
                  </div>
                  <div className="shrink-0 font-medium tabular-nums">
                    {formatINR(i.unitPricePaise * i.quantity)}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Subtotal</dt>
                <dd className="tabular-nums">{formatINR(subtotalPaise)}</dd>
              </div>
              {fulfilmentType === 'delivery' && (
                <div className="flex justify-between">
                  <dt className="text-slate-600">Estimated Delivery</dt>
                  <dd className="tabular-nums">{estimatedDelivery === 0 ? 'To be confirmed / Free' : formatINR(estimatedDelivery)}</dd>
                </div>
              )}
              {settings.taxEnabled && settings.taxRateBps > 0 && (
                <div className="text-xs text-slate-500">
                  {settings.taxLabel} ({(settings.taxRateBps / 100).toFixed(2)}%
                  {settings.taxInclusive ? ' incl.' : ' extra'}) is calculated by the server.
                </div>
              )}
            </dl>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {submitting ? 'Submitting Request...' : 'Submit Order Request'}
            </button>
            <p className="text-[11px] text-slate-500">
              All prices and totals are verified and recalculated on the server using live store records.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
