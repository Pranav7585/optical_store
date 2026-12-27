import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Glasses } from 'lucide-react';
import { BUSINESS_DEFAULTS } from '../../shared/constants';
import type { PublicProductDTO } from '../../shared/types';
import { categoryLabel, formatINR } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { AvailabilityBadge, OpticalImagePlaceholder, SampleBadge } from '../components/OpticalImage';

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<PublicProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const query = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? '';
  const brand = searchParams.get('brand') ?? '';
  const design = searchParams.get('design') ?? '';
  const color = searchParams.get('color') ?? '';
  const size = searchParams.get('size') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const onlyNew = searchParams.get('new') === 'true';

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      const qs = new URLSearchParams();
      if (query) qs.set('q', query);
      if (category) qs.set('category', category);
      if (brand) qs.set('brand', brand);
      if (design) qs.set('design', design);
      if (color) qs.set('color', color);
      if (size) qs.set('size', size);
      if (minPrice) qs.set('minPrice', minPrice);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (onlyNew) qs.set('new', 'true');

      apiFetch<{ products: PublicProductDTO[] }>(`/api/products?${qs.toString()}`)
        .then((res) => {
          if (active) setProducts(res.products ?? []);
        })
        .catch(() => {
          if (active) setProducts([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query ? 180 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, brand, design, color, size, minPrice, maxPrice, onlyNew]);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => setSearchParams({}, { replace: true });

  const filterFacets = useMemo(() => {
    const colors = new Set<string>();
    const sizes = new Set<string>();
    const designs = new Set<string>();
    for (const p of products) {
      if (p.designModel) designs.add(p.designModel);
      for (const v of p.variants) {
        if (v.color) colors.add(v.color);
        if (v.size) sizes.add(v.size);
      }
    }
    return {
      colors: Array.from(colors).sort(),
      sizes: Array.from(sizes).sort(),
      designs: Array.from(designs).sort(),
    };
  }, [products]);

  const activeFilterCount = [category, brand, design, color, size, minPrice, maxPrice, onlyNew ? '1' : ''].filter(
    Boolean,
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy-900">Eyewear Catalogue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search spectacle frames, sunglasses, and contact lenses. Public stock labels do not show exact store quantities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search name, model, SKU..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm focus:border-accent-600 focus:ring-2 focus:ring-accent-600/15 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Filters sidebar */}
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:col-span-3 lg:block`}>
          <div className="sticky top-20 space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-navy-900">
                Filters
              </h2>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:underline"
                >
                  <X className="h-3.5 w-3.5" /> Clear all
                </button>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Product Type</label>
              <select
                value={category}
                onChange={(e) => updateParam('category', e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All types</option>
                {BUSINESS_DEFAULTS.categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Brand</label>
              <select
                value={brand}
                onChange={(e) => updateParam('brand', e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All brands</option>
                {BUSINESS_DEFAULTS.brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Design / Model</label>
              <input
                type="text"
                value={design}
                onChange={(e) => updateParam('design', e.target.value)}
                placeholder="e.g. Aviator, Round..."
                list="design-options"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <datalist id="design-options">
                {filterFacets.designs.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Colour</label>
              <input
                type="text"
                value={color}
                onChange={(e) => updateParam('color', e.target.value)}
                placeholder="e.g. Black, Tortoise, Gold"
                list="color-options"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <datalist id="color-options">
                {filterFacets.colors.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Size</label>
              <input
                type="text"
                value={size}
                onChange={(e) => updateParam('size', e.target.value)}
                placeholder="e.g. Medium, 52-18-140"
                list="size-options"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <datalist id="size-options">
                {filterFacets.sizes.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Price Range (INR)</label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => updateParam('minPrice', e.target.value)}
                  placeholder="Min ₹"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => updateParam('maxPrice', e.target.value)}
                  placeholder="Max ₹"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={onlyNew}
                onChange={(e) => updateParam('new', e.target.checked ? 'true' : '')}
                className="rounded border-slate-300 text-accent-600"
              />
              New designs only
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="mb-4 flex items-center justify-between text-sm text-slate-600">
            <span>
              {loading ? 'Loading catalogue...' : `${products.length} product${products.length === 1 ? '' : 's'} found`}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Glasses className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">
                No matching eyewear found
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {activeFilterCount > 0 || query
                  ? 'Try clearing or widening your search filters.'
                  : 'Products added by Khatter Optical staff will appear here automatically.'}
              </p>
              {(activeFilterCount > 0 || query) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => {
                const img = product.images[0];
                const hasDiscount = product.discountPaise > 0;
                return (
                  <Link
                    key={product.id}
                    to={`/product/${product.slug}`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-navy-700/30 hover:shadow-md"
                  >
                    <div className="relative aspect-[5/4] overflow-hidden bg-[#eef0f3]">
                      {img ? (
                        <img
                          src={img.url}
                          alt={img.altText || product.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <OpticalImagePlaceholder category={product.category} className="h-full w-full" />
                      )}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {product.isNewDesign && (
                          <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            New
                          </span>
                        )}
                        {product.isSample && <SampleBadge />}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-navy-800">{product.brand}</span>
                        <span>{categoryLabel(product.category)}</span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-slate-900 group-hover:text-accent-600">
                        {product.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[product.frameType, product.designModel].filter(Boolean).join(' · ') ||
                          `${product.variants.length} variant${product.variants.length === 1 ? '' : 's'}`}
                      </p>
                      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold tabular-nums text-navy-900">
                            {formatINR(product.effectivePricePaise)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              {formatINR(product.basePricePaise)}
                            </span>
                          )}
                        </div>
                        <AvailabilityBadge availability={product.availability} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
