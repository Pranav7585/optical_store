import type { PublicAvailability } from './constants';
import type { AvailabilityOverride } from './types';

export function formatINR(paise: number): string {
  const rupees = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatINRStrict(paise: number): string {
  const rupees = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function paiseToRupeesString(paise: number): string {
  return ((Number(paise) || 0) / 100).toFixed(2);
}

export function bpsToPercentString(bps: number): string {
  return ((Number(bps) || 0) / 100).toFixed(2).replace(/\.00$/, '');
}

export function computePublicAvailability(
  availableQty: number,
  override: AvailabilityOverride | string | null | undefined,
): PublicAvailability {
  if (override === 'contact_to_order') return 'Contact the shop to order';
  if (override === 'out_of_stock') return 'Out of stock';
  return availableQty > 0 ? 'Available' : 'Out of stock';
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function formatDateTimeIN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatDateIN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function normalizeWhatsappDigits(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsappUrl(phone: string | null | undefined, message: string): string | null {
  const digits = normalizeWhatsappDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}

export interface CalculatedOrderTotals {
  subtotalPaise: number;
  discountPaise: number;
  deliveryFeePaise: number;
  loyaltyDiscountPaise: number;
  taxPaise: number;
  totalPaise: number;
}

export function calculateOrderTotals(input: {
  items: Array<{ quantity: number; unitPricePaise: number; lineDiscountPaise?: number }>;
  discountPaise?: number;
  deliveryFeePaise?: number;
  loyaltyDiscountPaise?: number;
  taxEnabled?: boolean;
  taxRateBps?: number;
  taxInclusive?: boolean;
}): CalculatedOrderTotals {
  const subtotalPaise = input.items.reduce((sum, item) => {
    const qty = Math.max(0, Math.round(item.quantity));
    const unit = Math.max(0, Math.round(item.unitPricePaise));
    const lineDisc = Math.max(0, Math.round(item.lineDiscountPaise ?? 0));
    return sum + Math.max(0, qty * unit - lineDisc);
  }, 0);

  const discountPaise = Math.min(subtotalPaise, Math.max(0, Math.round(input.discountPaise ?? 0)));
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);
  const loyaltyDiscountPaise = Math.min(afterDiscount, Math.max(0, Math.round(input.loyaltyDiscountPaise ?? 0)));
  const taxableGoods = Math.max(0, afterDiscount - loyaltyDiscountPaise);
  const deliveryFeePaise = Math.max(0, Math.round(input.deliveryFeePaise ?? 0));
  const rateBps = input.taxEnabled ? Math.max(0, Math.round(input.taxRateBps ?? 0)) : 0;

  let taxPaise = 0;
  let totalPaise = taxableGoods + deliveryFeePaise;

  if (rateBps > 0) {
    if (input.taxInclusive) {
      // Tax already included inside item prices
      taxPaise = Math.round((taxableGoods * rateBps) / (10000 + rateBps));
      totalPaise = taxableGoods + deliveryFeePaise;
    } else {
      taxPaise = Math.round((taxableGoods * rateBps) / 10000);
      totalPaise = taxableGoods + taxPaise + deliveryFeePaise;
    }
  }

  return {
    subtotalPaise,
    discountPaise,
    deliveryFeePaise,
    loyaltyDiscountPaise,
    taxPaise,
    totalPaise,
  };
}

export function categoryLabel(category: string): string {
  if (category === 'spectacle_frames') return 'Spectacle Frames';
  if (category === 'sunglasses') return 'Sunglasses';
  if (category === 'contact_lenses') return 'Contact Lenses';
  return category;
}

export function deliveryStatusLabel(status: string): string {
  const map: Record<string, string> = {
    pending_confirmation: 'Pending confirmation',
    scheduled: 'Scheduled',
    packed: 'Packed',
    out_for_delivery: 'Out for delivery',
    delivered: 'Delivered',
    failed: 'Delivery failed',
    cancelled: 'Cancelled',
  };
  return map[status] ?? status;
}

export function movementTypeLabel(type: string): string {
  const map: Record<string, string> = {
    arrival: 'Stock arrival',
    sale: 'Sale',
    return: 'Return',
    reservation: 'Reservation',
    release_reservation: 'Reservation released',
    manual_adjustment: 'Manual adjustment',
  };
  return map[type] ?? type;
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
