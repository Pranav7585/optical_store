import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Search, Edit2, Archive, Upload, Trash2, Boxes, X } from 'lucide-react';
import { BUSINESS_DEFAULTS, INVENTORY_MOVEMENT_TYPES } from '../../../shared/constants';
import type { AdminProductDTO, AdminVariantDTO, AvailabilityOverride, ProductCategory } from '../../../shared/types';
import { categoryLabel, formatINR, paiseToRupeesString, rupeesToPaise } from '../../../shared/utils';
import { apiFetch, uploadProductImage } from '../../lib/api';
import { AdminLayout } from '../../components/AdminLayout';
import { AvailabilityBadge, OpticalImagePlaceholder, SampleBadge } from '../../components/OpticalImage';

interface EditableVariant {
  id?: string;
  sku: string;
  color: string;
  size: string;
  priceOverrideRupees: string;
  discountOverrideRupees: string;
  stockQty: string;
  lowStockThreshold: string;
  availabilityOverride: AvailabilityOverride;
  active: boolean;
}

const emptyVariant = (prefix = ''): EditableVariant => ({
  sku: prefix ? `${prefix}-V1` : '',
  color: '',
  size: '',
  priceOverrideRupees: '',
  discountOverrideRupees: '',
  stockQty: '0',
  lowStockThreshold: '2',
  availabilityOverride: 'auto',
  active: true,
});

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState('');

  // Modal state
  const [editing, setEditing] = useState<AdminProductDTO | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form fields
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('spectacle_frames');
  const [brand, setBrand] = useState<string>('Local frames');
  const [description, setDescription] = useState('');
  const [frameType, setFrameType] = useState('');
  const [designModel, setDesignModel] = useState('');
  const [basePriceRupees, setBasePriceRupees] = useState('');
  const [discountRupees, setDiscountRupees] = useState('0');
  const [discountLabel, setDiscountLabel] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('2');
  const [availabilityOverride, setAvailabilityOverride] = useState<AvailabilityOverride>('auto');
  const [featured, setFeatured] = useState(false);
  const [isNewDesign, setIsNewDesign] = useState(false);
  const [requiresConfirmation, setRequiresConfirmation] = useState(true);
  const [variants, setVariants] = useState<EditableVariant[]>([emptyVariant()]);

  // Quick stock adjustment modal
  const [stockTarget, setStockTarget] = useState<{ product: AdminProductDTO; variant: AdminVariantDTO } | null>(null);
  const [moveType, setMoveType] = useState<(typeof INVENTORY_MOVEMENT_TYPES)[number]>('arrival');
  const [moveQty, setMoveQty] = useState('1');
  const [moveReason, setMoveReason] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (showArchived) qs.set('archived', 'true');
      const res = await apiFetch<{ products: AdminProductDTO[] }>(`/api/admin-products?${qs.toString()}`);
      setProducts(res.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [q, showArchived]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setSku('');
    setName('');
    setCategory('spectacle_frames');
    setBrand('Local frames');
    setDescription('');
    setFrameType('');
    setDesignModel('');
    setBasePriceRupees('');
    setDiscountRupees('0');
    setDiscountLabel('');
    setLowStockThreshold('2');
    setAvailabilityOverride('auto');
    setFeatured(false);
    setIsNewDesign(true);
    setRequiresConfirmation(true);
    setVariants([emptyVariant()]);
    setError('');
  };

  const openEdit = (p: AdminProductDTO) => {
    setCreating(false);
    setEditing(p);
    setSku(p.sku);
    setName(p.name);
    setCategory(p.category);
    setBrand(p.brand);
    setDescription(p.description);
    setFrameType(p.frameType ?? '');
    setDesignModel(p.designModel ?? '');
    setBasePriceRupees(paiseToRupeesString(p.basePricePaise));
    setDiscountRupees(paiseToRupeesString(p.discountPaise));
    setDiscountLabel(p.discountLabel ?? '');
    setLowStockThreshold(String(p.lowStockThreshold));
    setAvailabilityOverride(p.availabilityOverride);
    setFeatured(p.featured);
    setIsNewDesign(p.isNewDesign);
    setRequiresConfirmation(p.requiresConfirmation);
    setVariants(
      p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        size: v.size,
        priceOverrideRupees: v.priceOverridePaise !== null ? paiseToRupeesString(v.priceOverridePaise) : '',
        discountOverrideRupees: v.discountOverridePaise !== null ? paiseToRupeesString(v.discountOverridePaise) : '',
        stockQty: String(v.stockQty),
        lowStockThreshold: String(v.lowStockThreshold),
        availabilityOverride: v.availabilityOverride,
        active: v.active,
      })),
    );
    setError('');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        sku: sku.trim(),
        name: name.trim(),
        category,
        brand: brand.trim(),
        description,
        frameType: frameType.trim() || null,
        designModel: designModel.trim() || null,
        featured,
        isNewDesign,
        basePricePaise: rupeesToPaise(basePriceRupees),
        discountPaise: rupeesToPaise(discountRupees),
        discountLabel: discountLabel.trim() || null,
        lowStockThreshold: parseInt(lowStockThreshold, 10) || 2,
        availabilityOverride,
        requiresConfirmation,
        archived: editing?.archived ?? false,
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku.trim(),
          color: v.color.trim() || 'Standard',
          size: v.size.trim() || 'Standard',
          priceOverridePaise: v.priceOverrideRupees.trim() ? rupeesToPaise(v.priceOverrideRupees) : null,
          discountOverridePaise: v.discountOverrideRupees.trim() ? rupeesToPaise(v.discountOverrideRupees) : null,
          stockQty: v.id ? undefined : parseInt(v.stockQty, 10) || 0,
          lowStockThreshold: parseInt(v.lowStockThreshold, 10) || 2,
          availabilityOverride: v.availabilityOverride,
          active: v.active,
        })),
      };

      if (editing) {
        await apiFetch(`/api/admin-products/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin-products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setCreating(false);
      setEditing(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (p: AdminProductDTO) => {
    try {
      await apiFetch(`/api/admin-products/${p.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archived: !p.archived }),
      });
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update archive state.');
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!editing || !e.target.files?.[0]) return;
    setUploading(true);
    setError('');
    try {
      const res = await uploadProductImage(editing.id, e.target.files[0], editing.name);
      setEditing({ ...editing, images: [...editing.images, res.image] });
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleImageDelete = async (imageId: string) => {
    if (!editing) return;
    try {
      await apiFetch(`/api/media/${imageId}`, { method: 'DELETE' });
      setEditing({ ...editing, images: editing.images.filter((i) => i.id !== imageId) });
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete image.');
    }
  };

  const handleStockAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    try {
      await apiFetch('/api/admin-products/adjust-stock', {
        method: 'POST',
        body: JSON.stringify({
          variantId: stockTarget.variant.id,
          movementType: moveType,
          qtyDelta: parseInt(moveQty, 10) || 0,
          reason: moveReason.trim(),
        }),
      });
      setStockTarget(null);
      setMoveReason('');
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    }
  };

  return (
    <AdminLayout
      title="Products & Variants"
      subtitle="Manage catalogue, Netlify Blobs product photos, staff-only stock counts, and public availability"
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Plus className="h-4 w-4" /> Add Product
        </button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search SKU, name, brand, design, colour, or size..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived products
        </label>
      </div>

      {error && !creating && !editing && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white" />
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No products found. Click <strong>Add Product</strong> to create your first item.
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((p) => (
            <div key={p.id} className={`rounded-xl border bg-white p-4 ${p.archived ? 'border-slate-200 opacity-65' : 'border-slate-200'}`}>
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="h-24 w-32 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {p.images[0] ? (
                    <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                  ) : (
                    <OpticalImagePlaceholder category={p.category} className="h-full w-full" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-500">{p.sku}</span>
                    <span className="text-xs font-semibold text-navy-800">{p.brand}</span>
                    <span className="text-xs text-slate-500">{categoryLabel(p.category)}</span>
                    <AvailabilityBadge availability={p.availability} />
                    {p.isSample && <SampleBadge />}
                    {p.archived && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                        Archived
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-navy-900">{p.name}</h3>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Price: <strong className="text-navy-900 tabular-nums">{formatINR(p.basePricePaise - p.discountPaise)}</strong>
                    {p.designModel ? ` · Model: ${p.designModel}` : ''}
                    {p.frameType ? ` · ${p.frameType}` : ''}
                    {' · '}Staff total stock: <strong className="tabular-nums">{p.totalStockQty}</strong> (Reserved: {p.totalReservedQty})
                  </div>

                  {/* Variants table */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setStockTarget({ product: p, variant: v });
                          setMoveType('arrival');
                          setMoveQty('1');
                          setMoveReason('');
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs hover:border-accent-600 hover:bg-accent-50"
                        title="Click to record inventory movement"
                      >
                        <Boxes className="h-3.5 w-3.5 text-slate-500" />
                        <span className="font-medium text-slate-800">{v.color} / {v.size}</span>
                        <span className={`font-bold tabular-nums ${v.availableQty <= v.lowStockThreshold ? 'text-rose-600' : 'text-emerald-700'}`}>
                          Qty: {v.availableQty}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 items-start gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Edit2 className="h-3.5 w-3.5" /> Edit / Photos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                    title={p.archived ? 'Restore product' : 'Archive product'}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-8">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                {editing ? `Edit Product — ${editing.name}` : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => { setCreating(false); setEditing(null); }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Product Code / SKU *</label>
                  <input required value={sku} onChange={(e) => setSku(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700">Product Name *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Category *</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    {BUSINESS_DEFAULTS.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Brand *</label>
                  <input required list="brand-list" value={brand} onChange={(e) => setBrand(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  <datalist id="brand-list">
                    {BUSINESS_DEFAULTS.brands.map((b) => <option key={b} value={b} />)}
                  </datalist>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Frame Type</label>
                  <input value={frameType} onChange={(e) => setFrameType(e.target.value)} placeholder="Full Rim / Aviator" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Design / Model</label>
                  <input value={designModel} onChange={(e) => setDesignModel(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Base Price (INR) *</label>
                  <input required type="number" step="0.01" min="0" value={basePriceRupees} onChange={(e) => setBasePriceRupees(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Discount (INR)</label>
                  <input type="number" step="0.01" min="0" value={discountRupees} onChange={(e) => setDiscountRupees(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Discount Label</label>
                  <input value={discountLabel} onChange={(e) => setDiscountLabel(e.target.value)} placeholder="Optional badge" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Public Availability</label>
                  <select value={availabilityOverride} onChange={(e) => setAvailabilityOverride(e.target.value as AvailabilityOverride)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="auto">Auto (from stock)</option>
                    <option value="contact_to_order">Contact shop to order</option>
                    <option value="out_of_stock">Out of stock</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-medium text-slate-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> Featured</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={isNewDesign} onChange={(e) => setIsNewDesign(e.target.checked)} /> New design</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={requiresConfirmation} onChange={(e) => setRequiresConfirmation(e.target.checked)} /> Require staff confirmation</label>
              </div>

              {/* Variants */}
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">Variants (Colour / Size / Staff Stock)</h3>
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => [...prev, emptyVariant(sku || 'VAR')])}
                    className="text-xs font-semibold text-accent-600 hover:underline"
                  >
                    + Add Variant
                  </button>
                </div>
                {variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6">
                    <input required placeholder="Variant SKU" value={v.sku} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, sku: e.target.value } : x))} className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono" />
                    <input required placeholder="Colour" value={v.color} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, color: e.target.value } : x))} className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                    <input required placeholder="Size" value={v.size} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))} className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                    <input
                      type="number"
                      min="0"
                      disabled={Boolean(v.id)}
                      placeholder="Initial Qty"
                      title={v.id ? 'Use Inventory Log / stock adjust button to change existing stock' : 'Initial staff stock'}
                      value={v.stockQty}
                      onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, stockQty: e.target.value } : x))}
                      className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs disabled:bg-slate-100"
                    />
                    <select value={v.availabilityOverride} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, availabilityOverride: e.target.value as AvailabilityOverride } : x))} className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
                      <option value="auto">Auto</option>
                      <option value="contact_to_order">Contact shop</option>
                      <option value="out_of_stock">Out of stock</option>
                    </select>
                    <div className="flex items-center justify-end gap-2">
                      <input type="number" min="0" placeholder="Min" title="Low stock threshold" value={v.lowStockThreshold} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, lowStockThreshold: e.target.value } : x))} className="w-14 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                      {!v.id && variants.length > 1 && (
                        <button type="button" onClick={() => setVariants((p) => p.filter((_, i) => i !== idx))} className="text-rose-500">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Netlify Blobs Image Manager (available once product exists) */}
              {editing && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">Product Photos (Netlify Blobs)</h3>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent-50 px-3 py-1.5 text-xs font-semibold text-accent-600 hover:bg-blue-100">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Uploading...' : 'Upload Photo'}
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleImageUpload} disabled={uploading} />
                    </label>
                  </div>
                  {editing.images.length === 0 ? (
                    <p className="text-xs text-slate-500">No photos uploaded yet (JPEG/PNG/WebP/GIF, max 5 MB).</p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {editing.images.map((img) => (
                        <div key={img.id} className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200">
                          <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleImageDelete(img.id)}
                            className="absolute top-1 right-1 rounded bg-white/90 p-1 text-rose-600 shadow hover:bg-rose-50"
                            title="Delete image"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => { setCreating(false); setEditing(null); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-navy-900 px-5 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-navy-900">Record Inventory Change</h2>
            <p className="mt-1 text-xs text-slate-600">
              {stockTarget.product.name} — {stockTarget.variant.color} / {stockTarget.variant.size} (Current stock: <strong>{stockTarget.variant.stockQty}</strong>, reserved: <strong>{stockTarget.variant.reservedQty}</strong>)
            </p>
            <form onSubmit={handleStockAdjust} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Movement Type</label>
                <select value={moveType} onChange={(e) => setMoveType(e.target.value as typeof moveType)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="arrival">Stock arrival (+)</option>
                  <option value="sale">Sale (−)</option>
                  <option value="return">Customer return (+)</option>
                  <option value="reservation">Reserve stock</option>
                  <option value="release_reservation">Release reservation</option>
                  <option value="manual_adjustment">Manual adjustment (+ / −)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Quantity</label>
                <input required type="number" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Reason / Note *</label>
                <input required value={moveReason} onChange={(e) => setMoveReason(e.target.value)} placeholder="e.g. Supplier delivery invoice #..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setStockTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
                <button type="submit" className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white">Record Movement</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
