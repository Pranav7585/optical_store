import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  FileText,
  History,
  MessageCircle,
  Printer,
  Trash2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { DELIVERY_STATUSES, ORDER_STATUSES } from '../../../shared/constants';
import type {
  AdminProductDTO,
  AuditEventDTO,
  DeliveryStatus,
  InvoiceVersionDTO,
  OrderDTO,
  OrderStatus,
} from '../../../shared/types';
import {
  calculateOrderTotals,
  deliveryStatusLabel,
  formatDateTimeIN,
  formatINR,
  formatINRStrict,
  paiseToRupeesString,
  rupeesToPaise,
  toDatetimeLocalValue,
} from '../../../shared/utils';
import { apiFetch } from '../../lib/api';
import { useStaffAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { AdminLayout } from '../../components/AdminLayout';
import { OrderStatusBadge, PaymentStatusBadge, SampleBadge } from '../../components/OpticalImage';
import { InvoiceSheet } from '../../components/InvoiceSheet';

interface EditableItem {
  id?: string;
  productId?: string | null;
  variantId?: string | null;
  sku: string;
  productName: string;
  variantLabel: string;
  quantity: string;
  unitPriceRupees: string;
  lineDiscountRupees: string;
}

export function AdminOrdersPage() {
  const { staff } = useStaffAuth();
  const { settings } = useStore();
  const [params, setParams] = useSearchParams();

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [catalog, setCatalog] = useState<AdminProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Selected order drawer
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEventDTO[]>([]);
  const [activeTab, setActiveTab] = useState<'edit' | 'payments' | 'invoices' | 'audit'>('edit');
  const [viewingInvoice, setViewingInvoice] = useState<InvoiceVersionDTO | null>(null);

  // Order edit form
  const [editOrderDate, setEditOrderDate] = useState('');
  const [editBillingDate, setEditBillingDate] = useState('');
  const [editStatus, setEditStatus] = useState<OrderStatus>('Received');
  const [editConfirmed, setEditConfirmed] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editDiscountRupees, setEditDiscountRupees] = useState('0');
  const [editDeliveryRupees, setEditDeliveryRupees] = useState('0');
  const [editTaxEnabled, setEditTaxEnabled] = useState(false);
  const [editTaxLabel, setEditTaxLabel] = useState('GST');
  const [editTaxPercent, setEditTaxPercent] = useState('0');
  const [editTaxInclusive, setEditTaxInclusive] = useState(false);
  const [editStaffNotes, setEditStaffNotes] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editItems, setEditItems] = useState<EditableItem[]>([]);
  const [editDeliveryStatus, setEditDeliveryStatus] = useState<DeliveryStatus>('pending_confirmation');
  const [editDeliveryNotes, setEditDeliveryNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Record payment form
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer' | 'online'>('cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // WhatsApp helper result
  const [waResult, setWaResult] = useState<{ note: string; message: string; clickToChatUrl: string | null } | null>(null);

  // Create order modal
  const [showCreate, setShowCreate] = useState(params.get('create') === '1');
  const [newSource, setNewSource] = useState<'in_store' | 'phone'>('in_store');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newFulfilment, setNewFulfilment] = useState<'pickup' | 'delivery'>('pickup');
  const [newOrderDate, setNewOrderDate] = useState(toDatetimeLocalValue(new Date().toISOString()));
  const [newBillingDate, setNewBillingDate] = useState('');
  const [newDiscount, setNewDiscount] = useState('0');
  const [newDeliveryFee, setNewDeliveryFee] = useState('0');
  const [newDeductStock, setNewDeductStock] = useState(true);
  const [newItems, setNewItems] = useState<EditableItem[]>([
    { sku: 'CUSTOM', productName: '', variantLabel: 'Standard', quantity: '1', unitPriceRupees: '0', lineDiscountRupees: '0' },
  ]);

  const canEditPrices = staff?.role === 'owner' || Boolean(staff?.permissions.canEditPrices);
  const canEditDates = staff?.role === 'owner' || Boolean(staff?.permissions.canEditDates);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (statusFilter) qs.set('status', statusFilter);
      const [ordRes, prodRes] = await Promise.all([
        apiFetch<{ orders: OrderDTO[] }>(`/api/admin-orders?${qs.toString()}`),
        apiFetch<{ products: AdminProductDTO[] }>('/api/admin-products'),
      ]);
      setOrders(ordRes.orders ?? []);
      setCatalog(prodRes.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const populateEditForm = (o: OrderDTO) => {
    setEditOrderDate(toDatetimeLocalValue(o.orderDate));
    setEditBillingDate(toDatetimeLocalValue(o.billingDate));
    setEditStatus(o.status);
    setEditConfirmed(o.shopConfirmed);
    setEditCustomerName(o.customerName);
    setEditCustomerPhone(o.customerPhone);
    setEditDiscountRupees(paiseToRupeesString(o.discountPaise));
    setEditDeliveryRupees(paiseToRupeesString(o.deliveryFeePaise));
    setEditTaxEnabled(o.taxRateBps > 0);
    setEditTaxLabel(o.taxLabel || settings.taxLabel || 'GST');
    setEditTaxPercent((o.taxRateBps / 100).toString());
    setEditTaxInclusive(o.taxInclusive);
    setEditStaffNotes(o.internalStaffNotes ?? '');
    setEditReason('');
    setEditItems(
      o.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        variantId: it.variantId,
        sku: it.sku,
        productName: it.productName,
        variantLabel: it.variantLabel,
        quantity: String(it.quantity),
        unitPriceRupees: paiseToRupeesString(it.unitPricePaise),
        lineDiscountRupees: paiseToRupeesString(it.lineDiscountPaise),
      })),
    );
    setEditDeliveryStatus(o.delivery?.status ?? 'pending_confirmation');
    setEditDeliveryNotes(o.delivery?.staffNotes ?? '');
    setPayAmountRupees(paiseToRupeesString(Math.max(0, o.totalPaise - o.paidPaise)));
    setWaResult(null);
  };

  const openOrder = useCallback(async (orderId: string) => {
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ order: OrderDTO; auditEvents: AuditEventDTO[] }>(`/api/admin-orders/${orderId}`);
      setSelectedOrder(res.order);
      setAuditEvents(res.auditEvents ?? []);
      populateEditForm(res.order);
      setActiveTab('edit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order.');
    }
  }, [settings.taxLabel]);

  useEffect(() => {
    const targetId = params.get('id');
    if (targetId) {
      void openOrder(targetId);
    }
  }, [params, openOrder]);

  const previewTotals = calculateOrderTotals({
    items: editItems.map((i) => ({
      quantity: parseInt(i.quantity, 10) || 0,
      unitPricePaise: rupeesToPaise(i.unitPriceRupees),
      lineDiscountPaise: rupeesToPaise(i.lineDiscountRupees),
    })),
    discountPaise: rupeesToPaise(editDiscountRupees),
    deliveryFeePaise: rupeesToPaise(editDeliveryRupees),
    loyaltyDiscountPaise: selectedOrder?.loyaltyDiscountPaise ?? 0,
    taxEnabled: editTaxEnabled,
    taxRateBps: editTaxEnabled ? Math.round((parseFloat(editTaxPercent) || 0) * 100) : 0,
    taxInclusive: editTaxInclusive,
  });

  const handleSaveOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ order: OrderDTO; newInvoiceVersion: InvoiceVersionDTO | null }>(
        `/api/admin-orders/${selectedOrder.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            customerName: editCustomerName,
            customerPhone: editCustomerPhone,
            orderDate: canEditDates && editOrderDate ? new Date(editOrderDate).toISOString() : undefined,
            billingDate:
              canEditDates
                ? editBillingDate
                  ? new Date(editBillingDate).toISOString()
                  : null
                : undefined,
            status: editStatus,
            shopConfirmed: editConfirmed,
            discountPaise: rupeesToPaise(editDiscountRupees),
            deliveryFeePaise: rupeesToPaise(editDeliveryRupees),
            taxEnabled: editTaxEnabled,
            taxLabel: editTaxLabel,
            taxRateBps: editTaxEnabled ? Math.round((parseFloat(editTaxPercent) || 0) * 100) : 0,
            taxInclusive: editTaxInclusive,
            internalStaffNotes: editStaffNotes,
            reasonForChange: editReason.trim() || undefined,
            items: editItems.map((i) => ({
              id: i.id,
              productId: i.productId || null,
              variantId: i.variantId || null,
              sku: i.sku.trim() || 'ITEM',
              productName: i.productName.trim() || 'Item',
              variantLabel: i.variantLabel.trim() || 'Standard',
              quantity: Math.max(1, parseInt(i.quantity, 10) || 1),
              unitPricePaise: rupeesToPaise(i.unitPriceRupees),
              lineDiscountPaise: rupeesToPaise(i.lineDiscountRupees),
            })),
          }),
        },
      );

      // Update delivery status too
      if (selectedOrder.delivery) {
        await apiFetch(`/api/admin-orders/${selectedOrder.id}/delivery`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: editDeliveryStatus,
            staffNotes: editDeliveryNotes,
          }),
        });
      }

      setNotice(
        res.newInvoiceVersion
          ? `Order updated & audited. Earlier invoice preserved — new Invoice v${res.newInvoiceVersion.version} is now current.`
          : 'Order updated, totals recalculated server-side, and change recorded in audit history.',
      );
      await openOrder(selectedOrder.id);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save order changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinalizeInvoice = async () => {
    if (!selectedOrder) return;
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ invoice: InvoiceVersionDTO }>(
        `/api/admin-orders/${selectedOrder.id}/finalize-invoice`,
        {
          method: 'POST',
          body: JSON.stringify({
            reasonForChange: editReason.trim() || (selectedOrder.invoiceFinalized ? 'Re-issued invoice' : 'Initial invoice finalized'),
            billingDate: canEditDates && editBillingDate ? new Date(editBillingDate).toISOString() : undefined,
          }),
        },
      );
      setViewingInvoice(res.invoice);
      await openOrder(selectedOrder.id);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not finalize invoice.');
    }
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/admin-orders/${selectedOrder.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amountPaise: rupeesToPaise(payAmountRupees),
          method: payMethod,
          status: payMethod === 'online' ? 'pending' : 'confirmed',
          reference: payRef || null,
          notes: payNotes || null,
        }),
      });
      setPayRef('');
      setPayNotes('');
      setNotice('Payment recorded.');
      await openOrder(selectedOrder.id);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record payment.');
    }
  };

  const handleBuildWhatsapp = async (type: 'orderUpdate' | 'invoiceShare') => {
    if (!selectedOrder) return;
    const res = await apiFetch<{ note: string; message: string; clickToChatUrl: string | null }>(
      `/api/admin-orders/${selectedOrder.id}/whatsapp-message`,
      { method: 'POST', body: JSON.stringify({ type }) },
    );
    setWaResult(res);
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<{ order: OrderDTO }>('/api/admin-orders', {
        method: 'POST',
        body: JSON.stringify({
          source: newSource,
          customerName: newName,
          customerPhone: newPhone,
          fulfilmentType: newFulfilment,
          orderDate: newOrderDate ? new Date(newOrderDate).toISOString() : undefined,
          billingDate: newBillingDate ? new Date(newBillingDate).toISOString() : null,
          status: 'Confirmed',
          shopConfirmed: true,
          discountPaise: rupeesToPaise(newDiscount),
          deliveryFeePaise: rupeesToPaise(newDeliveryFee),
          deductStock: newDeductStock,
          items: newItems.map((i) => ({
            productId: i.productId || null,
            variantId: i.variantId || null,
            sku: i.sku.trim() || 'ITEM',
            productName: i.productName.trim() || 'Eyewear Item',
            variantLabel: i.variantLabel.trim() || 'Standard',
            quantity: Math.max(1, parseInt(i.quantity, 10) || 1),
            unitPricePaise: rupeesToPaise(i.unitPriceRupees),
            lineDiscountPaise: rupeesToPaise(i.lineDiscountRupees),
          })),
        }),
      });
      setShowCreate(false);
      setNewName('');
      setNewPhone('');
      setParams({}, { replace: true });
      await loadOrders();
      await openOrder(res.order.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create order.');
    } finally {
      setSaving(false);
    }
  };

  const addCatalogItemToNew = (variantId: string) => {
    for (const p of catalog) {
      const v = p.variants.find((x) => x.id === variantId);
      if (v) {
        setNewItems((prev) => [
          ...prev.filter((x) => x.productName.trim() !== ''),
          {
            productId: p.id,
            variantId: v.id,
            sku: v.sku,
            productName: p.name,
            variantLabel: `${v.color} / ${v.size}`,
            quantity: '1',
            unitPriceRupees: paiseToRupeesString(v.pricePaise),
            lineDiscountRupees: '0',
          },
        ]);
        return;
      }
    }
  };

  if (viewingInvoice) {
    return (
      <AdminLayout title={`Invoice ${viewingInvoice.invoiceNumber} v${viewingInvoice.version}`}>
        <InvoiceSheet
          snapshot={viewingInvoice.snapshot}
          isCurrent={viewingInvoice.isCurrent}
          onClose={() => setViewingInvoice(null)}
        />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Orders & Billing"
      subtitle="Manual editing for dates & prices, permanent audit history, and versioned INR invoices"
      actions={
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Plus className="h-4 w-4" /> New In-Store / Phone Order
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search order #, invoice #, customer, phone, SKU..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && !selectedOrder && !showCreate && (
        <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-800">{error}</div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order / Invoice</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => openOrder(o.id)}
                    className="cursor-pointer hover:bg-accent-50/40"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-mono font-bold text-navy-900">
                        {o.orderNumber}
                        {o.isSample && <SampleBadge />}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {o.currentInvoiceNumber ? `${o.currentInvoiceNumber} (v${o.currentInvoiceVersion})` : 'No finalized invoice'}
                        {' · '}{o.source.replace('_', ' ')}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600">{formatDateTimeIN(o.orderDate)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{o.customerName}</div>
                      <div className="text-xs text-slate-500">{o.customerPhone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <OrderStatusBadge status={o.status} />
                        {!o.shopConfirmed && o.status !== 'Cancelled' && (
                          <span className="text-[10px] font-semibold text-amber-700">Unconfirmed</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3"><PaymentStatusBadge status={o.paymentStatus} /></td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-navy-900">
                      {formatINRStrict(o.totalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Order Drawer / Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-6">
          <div className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-mono text-xl font-bold text-navy-900">{selectedOrder.orderNumber}</h2>
                  <OrderStatusBadge status={selectedOrder.status} />
                  <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                  {selectedOrder.isSample && <SampleBadge />}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Source: {selectedOrder.source.replace('_', ' ')}
                  {selectedOrder.currentInvoiceNumber
                    ? ` · Current Invoice: ${selectedOrder.currentInvoiceNumber} (v${selectedOrder.currentInvoiceVersion})`
                    : ' · Invoice not finalized yet'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFinalizeInvoice}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {selectedOrder.invoiceFinalized ? 'Issue New Invoice Version' : 'Finalize & Print Invoice'}
                </button>
                <button
                  type="button"
                  onClick={() => { setSelectedOrder(null); setParams({}, { replace: true }); }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {notice && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
              </div>
            )}
            {error && (
              <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-slate-200 text-sm font-medium">
              {[
                { key: 'edit', label: 'Edit Order & Totals' },
                { key: 'payments', label: `Payments (${selectedOrder.payments.length})` },
                { key: 'invoices', label: `Invoice Versions (${selectedOrder.invoiceVersions?.length ?? 0})` },
                { key: 'audit', label: `Audit History (${auditEvents.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key as typeof activeTab)}
                  className={`border-b-2 px-4 py-2 transition ${
                    activeTab === t.key
                      ? 'border-navy-900 text-navy-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'edit' && (
              <form onSubmit={handleSaveOrder} className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Customer Name</label>
                    <input value={editCustomerName} onChange={(e) => setEditCustomerName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Phone</label>
                    <input value={editCustomerPhone} onChange={(e) => setEditCustomerPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Order Date &amp; Time {!canEditDates && '(owner/permitted only)'}
                    </label>
                    <input
                      type="datetime-local"
                      disabled={!canEditDates}
                      value={editOrderDate}
                      onChange={(e) => setEditOrderDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Billing / Invoice Date {!canEditDates && '(restricted)'}
                    </label>
                    <input
                      type="datetime-local"
                      disabled={!canEditDates}
                      value={editBillingDate}
                      onChange={(e) => setEditBillingDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Order Status</label>
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as OrderStatus)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                      {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Delivery Status</label>
                    <select value={editDeliveryStatus} onChange={(e) => setEditDeliveryStatus(e.target.value as DeliveryStatus)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                      {DELIVERY_STATUSES.map((s) => <option key={s} value={s}>{deliveryStatusLabel(s)}</option>)}
                    </select>
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                      <input type="checkbox" checked={editConfirmed} onChange={(e) => setEditConfirmed(e.target.checked)} />
                      Shop confirmed availability &amp; price
                    </label>
                  </div>
                </div>

                {/* Line Items with manually editable unit prices */}
                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                      Order Items {!canEditPrices && '(unit price edit restricted)'}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setEditItems((prev) => [
                          ...prev,
                          { sku: 'ITEM', productName: '', variantLabel: 'Standard', quantity: '1', unitPriceRupees: '0', lineDiscountRupees: '0' },
                        ])
                      }
                      className="text-xs font-semibold text-accent-600 hover:underline"
                    >
                      + Add Line Item
                    </button>
                  </div>

                  {editItems.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-12">
                      <input placeholder="SKU" value={it.sku} onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, sku: e.target.value } : x))} className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono" />
                      <input placeholder="Product name" value={it.productName} onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, productName: e.target.value } : x))} className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1 text-xs" />
                      <input placeholder="Variant" value={it.variantLabel} onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, variantLabel: e.target.value } : x))} className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1 text-xs" />
                      <input type="number" min="1" placeholder="Qty" value={it.quantity} onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, quantity: e.target.value } : x))} className="sm:col-span-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums" />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={!canEditPrices}
                        placeholder="Unit ₹"
                        title="Manually editable unit price (INR)"
                        value={it.unitPriceRupees}
                        onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, unitPriceRupees: e.target.value } : x))}
                        className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums disabled:bg-slate-100"
                      />
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={!canEditPrices}
                          placeholder="Disc ₹"
                          value={it.lineDiscountRupees}
                          onChange={(e) => setEditItems((p) => p.map((x, i) => i === idx ? { ...x, lineDiscountRupees: e.target.value } : x))}
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums disabled:bg-slate-100"
                        />
                        {editItems.length > 1 && (
                          <button type="button" onClick={() => setEditItems((p) => p.filter((_, i) => i !== idx))} className="text-rose-500 p-1">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Charges & Configurable Tax */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 rounded-xl bg-slate-50 p-4 border border-slate-200">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Order Discount (₹)</label>
                    <input type="number" step="0.01" min="0" value={editDiscountRupees} onChange={(e) => setEditDiscountRupees(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Delivery Fee (₹)</label>
                    <input type="number" step="0.01" min="0" value={editDeliveryRupees} onChange={(e) => setEditDeliveryRupees(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <input type="checkbox" checked={editTaxEnabled} onChange={(e) => setEditTaxEnabled(e.target.checked)} />
                      Apply Tax ({editTaxLabel}) %
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!editTaxEnabled}
                      value={editTaxPercent}
                      onChange={(e) => setEditTaxPercent(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums disabled:bg-slate-100"
                    />
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Live Preview Total</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-navy-900">
                      {formatINRStrict(previewTotals.totalPaise)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Tax: {formatINR(previewTotals.taxPaise)} · Subtotal: {formatINR(previewTotals.subtotalPaise)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Internal Staff Notes</label>
                    <textarea rows={2} value={editStaffNotes} onChange={(e) => setEditStaffNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Reason for Edit (saved to Audit Log &amp; Invoice v+1)</label>
                    <textarea rows={2} value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="e.g. Adjusted frame price per owner approval..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                </div>

                {/* WhatsApp Click-to-Chat helper */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => handleBuildWhatsapp('orderUpdate')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Prepare Order Update WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBuildWhatsapp('invoiceShare')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Prepare Invoice WhatsApp
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="ml-auto rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Order Changes'}
                  </button>
                </div>

                {waResult && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-2">
                    <div className="text-emerald-900 font-medium">{waResult.note}</div>
                    <div className="rounded bg-white p-2 text-slate-700 border border-emerald-100">{waResult.message}</div>
                    {waResult.clickToChatUrl && (
                      <a href={waResult.clickToChatUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline">
                        Open in WhatsApp Click-to-Chat →
                      </a>
                    )}
                  </div>
                )}
              </form>
            )}

            {activeTab === 'payments' && (
              <div className="space-y-5">
                <form onSubmit={handleRecordPayment} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <input required type="number" step="0.01" min="0.01" placeholder="Amount (₹)" value={payAmountRupees} onChange={(e) => setPayAmountRupees(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums" />
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as typeof payMethod)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card (in-store)</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="online">Online (pending verification)</option>
                  </select>
                  <input placeholder="UPI Ref / Receipt #" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
                  <button type="submit" className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white">Record Payment</button>
                </form>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedOrder.payments.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">No payments recorded yet.</div>
                  ) : (
                    selectedOrder.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-4 py-3 text-sm">
                        <div>
                          <div className="font-semibold capitalize text-navy-900">{p.method.replace('_', ' ')} ({p.status})</div>
                          <div className="text-xs text-slate-500">
                            {formatDateTimeIN(p.paidAt)}
                            {p.reference ? ` · Ref: ${p.reference}` : ''}
                            {p.verifiedServerSide ? ' · Verified' : ' · Awaiting server verification'}
                          </div>
                        </div>
                        <div className="font-bold tabular-nums text-navy-900">{formatINRStrict(p.amountPaise)}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'invoices' && (
              <div className="space-y-3">
                {(!selectedOrder.invoiceVersions || selectedOrder.invoiceVersions.length === 0) ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                    No invoice finalized yet. Click <strong>Finalize &amp; Print Invoice</strong> above to create version 1.
                  </div>
                ) : (
                  selectedOrder.invoiceVersions.map((inv) => (
                    <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-navy-800" />
                          <span className="font-mono font-bold text-navy-900">{inv.invoiceNumber} · v{inv.version}</span>
                          {inv.isCurrent ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Current</span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Archived</span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Issued: {formatDateTimeIN(inv.createdAt)} · Billing Date: {formatDateTimeIN(inv.billingDate)}
                          {inv.reasonForChange ? ` · Note: ${inv.reasonForChange}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold tabular-nums text-navy-900">{formatINRStrict(inv.snapshot.totals.totalPaise)}</span>
                        <button
                          type="button"
                          onClick={() => setViewingInvoice(inv)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                        >
                          View / Print
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'audit' && (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {auditEvents.length === 0 ? (
                  <p className="text-sm text-slate-500">No audit entries yet.</p>
                ) : (
                  auditEvents.map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-navy-900">
                          <History className="h-3.5 w-3.5 text-accent-600" />
                          {a.summary}
                        </span>
                        <span className="text-slate-500 tabular-nums">{formatDateTimeIN(a.createdAt)}</span>
                      </div>
                      <div className="text-slate-600">By: <strong>{a.actorName || a.actorType}</strong></div>
                      {Boolean(a.previousValues || a.newValues) && (
                        <details className="pt-1">
                          <summary className="cursor-pointer font-medium text-accent-600">View previous &amp; updated values</summary>
                          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <pre className="overflow-x-auto rounded bg-white p-2 text-[10px] border border-slate-200">{JSON.stringify(a.previousValues, null, 2)}</pre>
                            <pre className="overflow-x-auto rounded bg-white p-2 text-[10px] border border-slate-200">{JSON.stringify(a.newValues, null, 2)}</pre>
                          </div>
                        </details>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create In-Store / Phone Order Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">Create In-Store / Phone Order</h2>
              <button type="button" onClick={() => { setShowCreate(false); setParams({}, { replace: true }); }} className="p-1 text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleCreateOrder} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select value={newSource} onChange={(e) => setNewSource(e.target.value as 'in_store' | 'phone')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="in_store">In-store order</option>
                  <option value="phone">Phone order</option>
                </select>
                <input required placeholder="Customer Name *" value={newName} onChange={(e) => setNewName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <input required placeholder="Phone *" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Order Date</label>
                  <input type="datetime-local" value={newOrderDate} onChange={(e) => setNewOrderDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Billing Date (optional)</label>
                  <input type="datetime-local" value={newBillingDate} onChange={(e) => setNewBillingDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Fulfilment</label>
                  <select value={newFulfilment} onChange={(e) => setNewFulfilment(e.target.value as 'pickup' | 'delivery')} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                    <option value="pickup">Store Pickup</option>
                    <option value="delivery">Local Delivery</option>
                  </select>
                </div>
              </div>

              {catalog.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-600">Quick-add from catalogue</label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) addCatalogItemToNew(e.target.value);
                      e.target.value = '';
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Choose product variant...</option>
                    {catalog.flatMap((p) =>
                      p.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {p.name} — {v.color}/{v.size} ({formatINR(v.pricePaise)}) [Qty: {v.availableQty}]
                        </option>
                      )),
                    )}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                {newItems.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input required placeholder="Item name" value={it.productName} onChange={(e) => setNewItems((p) => p.map((x, i) => i === idx ? { ...x, productName: e.target.value } : x))} className="col-span-5 rounded border border-slate-300 px-2 py-1.5 text-xs" />
                    <input placeholder="Variant" value={it.variantLabel} onChange={(e) => setNewItems((p) => p.map((x, i) => i === idx ? { ...x, variantLabel: e.target.value } : x))} className="col-span-3 rounded border border-slate-300 px-2 py-1.5 text-xs" />
                    <input type="number" min="1" value={it.quantity} onChange={(e) => setNewItems((p) => p.map((x, i) => i === idx ? { ...x, quantity: e.target.value } : x))} className="col-span-1 rounded border border-slate-300 px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" min="0" placeholder="₹" value={it.unitPriceRupees} onChange={(e) => setNewItems((p) => p.map((x, i) => i === idx ? { ...x, unitPriceRupees: e.target.value } : x))} className="col-span-3 rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums" />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Discount (₹)</label>
                  <input type="number" step="0.01" min="0" value={newDiscount} onChange={(e) => setNewDiscount(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Delivery Fee (₹)</label>
                  <input type="number" step="0.01" min="0" value={newDeliveryFee} onChange={(e) => setNewDeliveryFee(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={newDeductStock} onChange={(e) => setNewDeductStock(e.target.checked)} />
                Deduct matching catalogue variant stock &amp; log sale movement
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-navy-900 px-5 py-2 text-sm font-semibold text-white">
                  {saving ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
