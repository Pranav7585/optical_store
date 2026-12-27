import { Glasses, Sun, Eye } from 'lucide-react';
import type { PublicAvailability } from '../../shared/constants';

export function OpticalImagePlaceholder({
  category,
  className = '',
}: {
  category?: string;
  className?: string;
}) {
  const Icon = category === 'sunglasses' ? Sun : category === 'contact_lenses' ? Eye : Glasses;
  return (
    <div
      className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-200/70 text-navy-800/45 ${className}`}
    >
      <Icon className="h-12 w-12 stroke-[1.25]" />
      <span className="mt-2 text-[11px] font-medium tracking-wider uppercase text-slate-400">
        Photo Pending
      </span>
    </div>
  );
}

export function AvailabilityBadge({ availability }: { availability: PublicAvailability }) {
  if (availability === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Available
      </span>
    );
  }
  if (availability === 'Out of stock') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Out of stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-inset ring-sky-600/20">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      Contact the shop to order
    </span>
  );
}

export function SampleBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-inset ring-amber-600/25 ${className}`}
    >
      Sample Data
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Received: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    Confirmed: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    Preparing: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    'Ready for delivery': 'bg-cyan-50 text-cyan-800 ring-cyan-600/20',
    'Out for delivery': 'bg-purple-50 text-purple-700 ring-purple-600/20',
    Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        styles[status] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20'
      }`}
    >
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    partially_paid: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    pending: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    refunded: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  };
  const labels: Record<string, string> = {
    paid: 'Paid',
    partially_paid: 'Partially Paid',
    pending: 'Pending',
    refunded: 'Refunded',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        styles[status] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20'
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}
