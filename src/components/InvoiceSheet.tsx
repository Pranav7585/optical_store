import { Printer } from 'lucide-react';
import type { InvoiceSnapshot } from '../../shared/types';
import { bpsToPercentString, formatDateIN, formatDateTimeIN, formatINRStrict } from '../../shared/utils';
import { SampleBadge } from './OpticalImage';

export function InvoiceSheet({
  snapshot,
  isCurrent = true,
  onClose,
}: {
  snapshot: InvoiceSnapshot;
  isCurrent?: boolean;
  onClose?: () => void;
}) {
  const balanceDue = Math.max(0, snapshot.totals.totalPaise - snapshot.totals.paidPaise);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold">
            {snapshot.invoiceNumber} · v{snapshot.version}
          </span>
          {isCurrent ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20">
              Current
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20">
              Archived Version
            </span>
          )}
          {snapshot.isSample && <SampleBadge />}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-navy-800"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          )}
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-navy-900">{snapshot.shop.name}</h2>
              {snapshot.isSample && <SampleBadge />}
            </div>
            <p className="mt-1 max-w-xs text-sm text-slate-600">{snapshot.shop.location}</p>
            {snapshot.shop.phone && <p className="mt-1 text-sm text-slate-600">Phone: {snapshot.shop.phone}</p>}
            {snapshot.shop.email && <p className="text-sm text-slate-600">Email: {snapshot.shop.email}</p>}
            {snapshot.shop.gstNumber && (
              <p className="mt-1 text-xs font-medium text-slate-700">GSTIN: {snapshot.shop.gstNumber}</p>
            )}
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-semibold uppercase tracking-widest text-accent-600">
              {isCurrent ? 'Invoice / Receipt' : 'Archived Invoice Version'}
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums text-navy-900">{snapshot.invoiceNumber}</div>
            <div className="text-xs text-slate-500">Version {snapshot.version}</div>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-slate-500">Order #:</dt>
                <dd className="font-medium tabular-nums text-slate-900">{snapshot.orderNumber}</dd>
              </div>
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-slate-500">Order Date:</dt>
                <dd className="tabular-nums text-slate-900">{formatDateTimeIN(snapshot.orderDate)}</dd>
              </div>
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-slate-500">Billing Date:</dt>
                <dd className="font-medium tabular-nums text-slate-900">{formatDateIN(snapshot.billingDate)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Bill To / Delivery To */}
        <div className="grid grid-cols-1 gap-6 border-b border-slate-200 py-5 sm:grid-cols-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer / Bill To</div>
            <p className="mt-1 font-semibold text-slate-900">{snapshot.customer.name}</p>
            <p className="text-sm text-slate-700">{snapshot.customer.phone}</p>
            {snapshot.customer.email && <p className="text-sm text-slate-600">{snapshot.customer.email}</p>}
            {snapshot.customer.billingAddress && (
              <p className="mt-1 text-sm text-slate-600">
                {snapshot.customer.billingAddress.line1}
                {snapshot.customer.billingAddress.line2 ? `, ${snapshot.customer.billingAddress.line2}` : ''}
                <br />
                {snapshot.customer.billingAddress.city}, {snapshot.customer.billingAddress.state}{' '}
                {snapshot.customer.billingAddress.pincode}
              </p>
            )}
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Fulfilment</div>
            <p className="mt-1 text-sm font-medium capitalize text-slate-900">
              {snapshot.fulfilmentType === 'delivery' ? 'Local Delivery' : 'Store Pickup'}
            </p>
            {snapshot.fulfilmentType === 'delivery' && snapshot.customer.deliveryAddress && (
              <p className="mt-1 text-sm text-slate-600">
                {snapshot.customer.deliveryAddress.line1}
                {snapshot.customer.deliveryAddress.line2 ? `, ${snapshot.customer.deliveryAddress.line2}` : ''}
                <br />
                {snapshot.customer.deliveryAddress.city}, {snapshot.customer.deliveryAddress.state}{' '}
                {snapshot.customer.deliveryAddress.pincode}
                {snapshot.customer.deliveryAddress.landmark
                  ? ` (Near ${snapshot.customer.deliveryAddress.landmark})`
                  : ''}
              </p>
            )}
            {snapshot.reasonForChange && (
              <div className="mt-3 rounded bg-slate-50 p-2 text-xs text-slate-600">
                <span className="font-semibold">Revision note:</span> {snapshot.reasonForChange}
              </div>
            )}
          </div>
        </div>

        {/* Line Items */}
        <div className="overflow-x-auto py-5">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="pb-2.5 pr-3">Item</th>
                <th className="pb-2.5 px-3">SKU</th>
                <th className="pb-2.5 px-3 text-right">Qty</th>
                <th className="pb-2.5 px-3 text-right">Unit Price</th>
                <th className="pb-2.5 px-3 text-right">Discount</th>
                <th className="pb-2.5 pl-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.items.map((item, idx) => (
                <tr key={`${item.sku}-${idx}`}>
                  <td className="py-3 pr-3">
                    <div className="font-medium text-slate-900">{item.productName}</div>
                    <div className="text-xs text-slate-500">{item.variantLabel}</div>
                  </td>
                  <td className="py-3 px-3 text-xs font-mono text-slate-600">{item.sku}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-900">{item.quantity}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-900">
                    {formatINRStrict(item.unitPricePaise)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {item.lineDiscountPaise > 0 ? `-${formatINRStrict(item.lineDiscountPaise)}` : '—'}
                  </td>
                  <td className="py-3 pl-3 text-right font-medium tabular-nums text-slate-900">
                    {formatINRStrict(item.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex flex-col justify-between gap-6 border-t border-slate-200 pt-5 sm:flex-row">
          <div className="max-w-sm space-y-2 text-xs text-slate-600">
            {snapshot.payments.length > 0 && (
              <div>
                <div className="mb-1 font-semibold uppercase tracking-wider text-slate-500">Recorded Payments</div>
                <ul className="space-y-1">
                  {snapshot.payments.map((p, idx) => (
                    <li key={idx} className="flex justify-between gap-3">
                      <span className="capitalize">
                        {p.method.replace('_', ' ')} ({p.status}){p.reference ? ` · ${p.reference}` : ''}
                      </span>
                      <span className="font-medium tabular-nums">{formatINRStrict(p.amountPaise)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="pt-2 text-[11px] text-slate-500">
              All amounts are in Indian Rupees (INR). Please retain this invoice for store support and returns.
            </p>
          </div>

          <dl className="w-full space-y-1.5 text-sm sm:w-72">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd className="tabular-nums text-slate-900">{formatINRStrict(snapshot.totals.subtotalPaise)}</dd>
            </div>
            {snapshot.totals.discountPaise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Order Discount</dt>
                <dd className="tabular-nums">-{formatINRStrict(snapshot.totals.discountPaise)}</dd>
              </div>
            )}
            {snapshot.totals.loyaltyDiscountPaise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Loyalty ({snapshot.totals.loyaltyPointsRedeemed} pts)</dt>
                <dd className="tabular-nums">-{formatINRStrict(snapshot.totals.loyaltyDiscountPaise)}</dd>
              </div>
            )}
            {snapshot.totals.deliveryFeePaise > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-600">Delivery Charge</dt>
                <dd className="tabular-nums text-slate-900">{formatINRStrict(snapshot.totals.deliveryFeePaise)}</dd>
              </div>
            )}
            {snapshot.totals.taxRateBps > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  {snapshot.totals.taxLabel || 'Tax'} ({bpsToPercentString(snapshot.totals.taxRateBps)}%
                  {snapshot.totals.taxInclusive ? ' incl.' : ''})
                </dt>
                <dd className="tabular-nums text-slate-900">{formatINRStrict(snapshot.totals.taxPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-900">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatINRStrict(snapshot.totals.totalPaise)}</dd>
            </div>
            <div className="flex justify-between text-sm text-slate-700">
              <dt>Paid</dt>
              <dd className="tabular-nums">{formatINRStrict(snapshot.totals.paidPaise)}</dd>
            </div>
            <div className="flex justify-between text-sm font-semibold text-navy-900">
              <dt>Balance Due</dt>
              <dd className="tabular-nums">{formatINRStrict(balanceDue)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
