import { Link } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../../shared/utils';
import { AvailabilityBadge, OpticalImagePlaceholder } from '../components/OpticalImage';

export function CartPage() {
  const { items, subtotalPaise, updateQty, removeItem, clearCart } = useCart();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-600">
          Browse our frames, sunglasses, and contact lenses to add items for store confirmation.
        </p>
        <Link
          to="/catalogue"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800"
        >
          Explore Catalogue <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <h1 className="font-display text-3xl font-bold text-navy-900">Shopping Cart</h1>
        <button
          type="button"
          onClick={clearCart}
          className="text-xs font-medium text-rose-600 hover:underline"
        >
          Clear cart
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {items.map((item) => (
            <div
              key={item.variantId}
              className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              <div className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <OpticalImagePlaceholder className="h-full w-full" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-navy-800">{item.brand}</div>
                <div className="truncate font-display text-base font-bold text-slate-900">{item.name}</div>
                <div className="text-xs text-slate-500">
                  {item.variantLabel} · <span className="font-mono">{item.sku}</span>
                </div>
                <div className="mt-1.5">
                  <AvailabilityBadge availability={item.availability} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div className="font-bold tabular-nums text-navy-900">
                  {formatINR(item.unitPricePaise * item.quantity)}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-slate-300">
                    <button
                      type="button"
                      onClick={() => updateQty(item.variantId, item.quantity - 1)}
                      className="px-2.5 py-1 text-sm text-slate-600 hover:text-navy-900"
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.variantId, item.quantity + 1)}
                      className="px-2.5 py-1 text-sm text-slate-600 hover:text-navy-900"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-navy-900">Order Estimate</h2>
            <div className="flex justify-between text-sm text-slate-700">
              <span>Items subtotal</span>
              <span className="font-semibold tabular-nums">{formatINR(subtotalPaise)}</span>
            </div>
            <p className="text-xs text-slate-500">
              Final prices, applicable taxes (if configured by the store), and delivery fees are recalculated server-side and confirmed by staff before payment.
            </p>
            <Link
              to="/checkout"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/catalogue"
              className="block text-center text-xs font-medium text-accent-600 hover:underline"
            >
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
