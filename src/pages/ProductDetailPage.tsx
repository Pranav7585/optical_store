import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingBag,
  Check,
  AlertCircle,
  MessageCircle,
  ShieldCheck,
  Eye,
  MapPin,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Zap,
  CheckCircle2,
  Glasses,
  Sun,
} from 'lucide-react';
import type { PublicProductDTO } from '../../shared/types';
import { buildWhatsappUrl, categoryLabel, formatINR } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { AvailabilityBadge, OpticalImagePlaceholder, SampleBadge } from '../components/OpticalImage';

function colorSwatch(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('gold')) return '#d4af37';
  if (n.includes('silver') || n.includes('gunmetal')) return '#94a3b8';
  if (n.includes('white') || n.includes('ivory')) return '#f8fafc';
  if (n.includes('clear') || n.includes('transparent') || n.includes('crystal')) return '#e2e8f0';
  if (n.includes('blue') || n.includes('navy') || n.includes('cobalt')) return '#1d4ed8';
  if (n.includes('green') || n.includes('olive')) return '#15803d';
  if (n.includes('brown') || n.includes('tortoise') || n.includes('amber')) return '#78350f';
  if (n.includes('purple') || n.includes('plum') || n.includes('violet')) return '#6b21a8';
  if (n.includes('pink') || n.includes('rose')) return '#be185d';
  return '#0f172a';
}

function Accordion({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-navy-900 hover:text-accent-600"
      >
        <span>{title}</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-4 text-sm leading-relaxed text-slate-600">{children}</div>}
    </div>
  );
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { settings } = useStore();
  const [product, setProduct] = useState<PublicProductDTO | null>(null);
  const [related, setRelated] = useState<PublicProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    apiFetch<{ product: PublicProductDTO }>(`/api/products/${encodeURIComponent(slug || '')}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setSelectedVariantId(res.product.variants[0]?.id ?? '');
        setActiveImageIdx(0);
        setQty(1);
        apiFetch<{ products: PublicProductDTO[] }>(
          `/api/products?category=${encodeURIComponent(res.product.category)}&limit=8`,
        )
          .then((r) => {
            if (!active) return;
            setRelated((r.products ?? []).filter((p) => p.id !== res.product.id).slice(0, 4));
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="aspect-square animate-pulse rounded-3xl bg-white lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-6 w-1/3 animate-pulse rounded bg-white" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-white" />
            <div className="h-24 w-full animate-pulse rounded bg-white" />
            <div className="h-14 w-full animate-pulse rounded bg-white" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="font-display text-2xl font-bold text-navy-900">Product not found</h1>
        <p className="mt-2 text-sm text-slate-600">This item may have been archived or removed.</p>
        <Link
          to="/catalogue"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Catalogue
        </Link>
      </div>
    );
  }

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const displayImage = product.images[activeImageIdx] ?? product.images[0];
  const displayPrice = selectedVariant ? selectedVariant.pricePaise : product.effectivePricePaise;
  const originalPrice = selectedVariant ? selectedVariant.originalPricePaise : product.basePricePaise;
  const hasDiscount = originalPrice > displayPrice;
  const savingsPaise = Math.max(0, originalPrice - displayPrice);
  const savingsPct = hasDiscount && originalPrice > 0 ? Math.round((savingsPaise / originalPrice) * 100) : 0;
  const availability = selectedVariant ? selectedVariant.availability : product.availability;
  const canOrder = availability !== 'Out of stock' && Boolean(selectedVariant);

  const whatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    `Hello ${settings.businessName}, I am interested in "${product.name}" (${
      selectedVariant ? `${selectedVariant.color}, Size: ${selectedVariant.size}, SKU: ${selectedVariant.sku}` : product.sku
    }) listed at ${formatINR(displayPrice)}. Please confirm availability and final price.`,
  );

  const pushToCart = () => {
    if (!selectedVariant) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      sku: selectedVariant.sku,
      name: product.name,
      brand: product.brand,
      variantLabel: selectedVariant.variantLabel || `${selectedVariant.color} / ${selectedVariant.size}`,
      unitPricePaise: selectedVariant.pricePaise,
      imageUrl: product.images[0]?.url ?? null,
      quantity: qty,
      availability: selectedVariant.availability,
    });
  };

  const handleAdd = () => {
    pushToCart();
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    pushToCart();
    navigate('/checkout');
  };

  const isSunglasses = product.category === 'sunglasses';

  return (
    <div className="pb-24 lg:pb-12">
      {/* Breadcrumb bar */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-3 text-xs text-slate-500 sm:px-6 lg:px-8">
          <Link to="/" className="hover:text-navy-900">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <Link to={`/catalogue?category=${product.category}`} className="hover:text-navy-900 whitespace-nowrap">
            {categoryLabel(product.category)}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-medium text-navy-900">{product.name}</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* LEFT: Gallery */}
          <div className="space-y-4 lg:col-span-6">
            <div className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-[#eef0f3] aspect-square sm:aspect-[5/4] shadow-sm">
              {displayImage ? (
                <img
                  src={displayImage.url}
                  alt={displayImage.altText || product.name}
                  className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
                />
              ) : (
                <OpticalImagePlaceholder category={product.category} className="h-full w-full" />
              )}

              {/* Corner badges */}
              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                {product.isNewDesign && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy-900 px-3 py-1 text-[11px] font-semibold text-white shadow">
                    <Sparkles className="h-3 w-3 text-sky-300" /> New Design
                  </span>
                )}
                {hasDiscount && savingsPct > 0 && (
                  <span className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white shadow">
                    Save {savingsPct}%
                  </span>
                )}
                {product.isSample && <SampleBadge />}
              </div>
            </div>

            {/* Thumbnails */}
            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-2xl border-2 bg-white transition ${
                      idx === activeImageIdx ? 'border-accent-600 shadow-sm' : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt={img.altText || product.name} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Quick visual trust strip (desktop) */}
            <div className="hidden grid-cols-3 gap-3 pt-2 sm:grid">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center">
                <Eye className="mx-auto h-5 w-5 text-accent-600" />
                <div className="mt-1.5 text-xs font-bold text-navy-900">Computerized</div>
                <div className="text-[11px] text-slate-500">In-store eye testing</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center">
                <ShieldCheck className="mx-auto h-5 w-5 text-emerald-600" />
                <div className="mt-1.5 text-xs font-bold text-navy-900">Pay After Confirm</div>
                <div className="text-[11px] text-slate-500">Zero upfront risk</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center">
                <MapPin className="mx-auto h-5 w-5 text-navy-800" />
                <div className="mt-1.5 text-xs font-bold text-navy-900">Kapurthala Store</div>
                <div className="text-[11px] text-slate-500">Pickup or local delivery</div>
              </div>
            </div>
          </div>

          {/* RIGHT: CRO Conversion Column */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-600">
                    {isSunglasses ? <Sun className="h-3.5 w-3.5" /> : <Glasses className="h-3.5 w-3.5" />}
                    <span>{product.brand}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">{categoryLabel(product.category)}</span>
                  </div>
                  <AvailabilityBadge availability={availability} />
                </div>

                <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
                  {product.name}
                </h1>

                <p className="mt-1 text-xs font-mono text-slate-500">
                  SKU: {selectedVariant?.sku || product.sku}
                  {product.designModel ? ` · Model: ${product.designModel}` : ''}
                  {product.frameType ? ` · ${product.frameType}` : ''}
                </p>
              </div>

              {/* Price block */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-3xl font-extrabold tabular-nums text-navy-900 sm:text-4xl">
                    {formatINR(displayPrice)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-lg text-slate-400 line-through tabular-nums">
                        {formatINR(originalPrice)}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        You save {formatINR(savingsPaise)}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Indian Rupees (INR). Final bill &amp; availability confirmed by Khatter Optical staff before payment.
                </p>
              </div>

              {product.description && (
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">{product.description}</p>
              )}

              <ul className="grid grid-cols-1 gap-2 text-xs font-medium text-slate-700 sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{isSunglasses ? 'Outdoor glare & sun-comfort tint' : 'Prescription lens ready frame'}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>In-store trial &amp; nose-pad fitting</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Staff verifies exact piece before billing</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Pay Cash / UPI at store confirmation</span>
                </li>
              </ul>

              {/* Variant Selector */}
              {product.variants.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-slate-700">
                      Select Colour &amp; Size
                    </span>
                    {selectedVariant && (
                      <span className="font-medium text-navy-900">
                        {selectedVariant.color} · {selectedVariant.size}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {product.variants.map((v) => {
                      const selected = v.id === selectedVariant?.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-sm transition ${
                            selected
                              ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                              : 'border-slate-300 bg-white text-slate-800 hover:border-navy-700'
                          }`}
                        >
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full ring-1 ${
                              selected ? 'ring-white/60' : 'ring-slate-300'
                            }`}
                            style={{ backgroundColor: colorSwatch(v.color) }}
                          />
                          <div>
                            <div className="text-xs font-bold leading-tight">{v.color}</div>
                            <div className={`text-[11px] leading-tight ${selected ? 'text-sky-200' : 'text-slate-500'}`}>
                              {v.size}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity & CTAs */}
              {canOrder ? (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-xl border border-slate-300 bg-white">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="px-3.5 py-3 text-base font-medium text-slate-600 hover:text-navy-900"
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(20, q + 1))}
                        className="px-3.5 py-3 text-base font-medium text-slate-600 hover:text-navy-900"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAdd}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-navy-900 bg-white px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-navy-900 hover:text-white"
                    >
                      {added ? <Check className="h-4 w-4 text-emerald-600" /> : <ShoppingBag className="h-4 w-4" />}
                      {added ? 'Added to Cart!' : 'Add to Cart'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-accent-600"
                  >
                    <Zap className="h-4 w-4 text-sky-300" />
                    Order / Reserve Now — {formatINR(displayPrice * qty)}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-800">
                  Currently out of stock. Contact Khatter Optical to check upcoming restocks.
                </div>
              )}

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Ask Staff on WhatsApp
                </a>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-50 p-3.5 text-xs text-navy-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
                <p>{settings.confirmationNotice}</p>
              </div>

              {/* Accordions */}
              <div className="border-t border-slate-200 pt-2">
                <Accordion title="Frame Specifications & Sizing" defaultOpen>
                  <dl className="grid grid-cols-2 gap-y-2 text-xs">
                    <dt className="text-slate-500">Category</dt>
                    <dd className="font-medium text-navy-900">{categoryLabel(product.category)}</dd>
                    <dt className="text-slate-500">Brand / Collection</dt>
                    <dd className="font-medium text-navy-900">{product.brand}</dd>
                    {product.frameType && (
                      <>
                        <dt className="text-slate-500">Frame Style</dt>
                        <dd className="font-medium text-navy-900">{product.frameType}</dd>
                      </>
                    )}
                    {product.designModel && (
                      <>
                        <dt className="text-slate-500">Design / Model</dt>
                        <dd className="font-mono font-medium text-navy-900">{product.designModel}</dd>
                      </>
                    )}
                    {selectedVariant && (
                      <>
                        <dt className="text-slate-500">Selected Size</dt>
                        <dd className="font-medium text-navy-900">{selectedVariant.size}</dd>
                        <dt className="text-slate-500">Selected Colour</dt>
                        <dd className="font-medium text-navy-900">{selectedVariant.color}</dd>
                      </>
                    )}
                  </dl>
                </Accordion>

                <Accordion title="Pickup, Delivery & Payment Process">
                  <p>
                    Place your order request without paying online. Our Kapurthala store team checks the physical piece, confirms final pricing and delivery charge (if local delivery is chosen), and then shares payment options (Cash / UPI / In-store Card).
                  </p>
                  <p className="mt-2 font-medium text-navy-900">{settings.location}</p>
                </Accordion>

                <Accordion title="Care Instructions">
                  <ul className="list-disc space-y-1 pl-4 text-xs">
                    <li>Clean lenses gently with a soft microfiber cloth and optical spray.</li>
                    <li>Store inside a protective hard case when not in use.</li>
                    <li>Avoid leaving eyewear on car dashboards or near direct heat.</li>
                  </ul>
                </Accordion>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-16 border-t border-slate-200 pt-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-navy-900">You May Also Like</h2>
                <p className="mt-0.5 text-sm text-slate-600">More {categoryLabel(product.category).toLowerCase()} from Khatter Optical.</p>
              </div>
              <Link
                to={`/catalogue?category=${product.category}`}
                className="text-sm font-semibold text-accent-600 hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/product/${item.slug}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-md"
                >
                  <div className="aspect-[5/4] overflow-hidden bg-[#eef0f3]">
                    {item.images[0] ? (
                      <img
                        src={item.images[0].url}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <OpticalImagePlaceholder category={item.category} className="h-full w-full" />
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] font-semibold text-navy-800">{item.brand}</div>
                    <div className="mt-0.5 truncate text-sm font-bold text-slate-900 group-hover:text-accent-600">
                      {item.name}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="font-bold tabular-nums text-navy-900">{formatINR(item.effectivePricePaise)}</span>
                      <span className="text-[10px] font-semibold text-emerald-700">{item.availability === 'Available' ? 'Available' : 'Enquire'}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sticky Mobile Bottom CTA Bar */}
      <div className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Total Price</div>
            <div className="text-lg font-extrabold tabular-nums text-navy-900">{formatINR(displayPrice * qty)}</div>
          </div>
          {canOrder ? (
            <button
              type="button"
              onClick={handleBuyNow}
              className="flex-1 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white shadow"
            >
              Order / Reserve Now
            </button>
          ) : (
            <span className="rounded-xl bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700">
              Out of stock
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
