import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  Glasses,
  Sun,
  Sparkles,
  ShieldCheck,
  MapPin,
  MessageCircle,
  Clock,
  Tag,
  AlertCircle,
} from 'lucide-react';
import { BUSINESS_DEFAULTS } from '../../shared/constants';
import type { PromotionDTO, PublicProductDTO } from '../../shared/types';
import { buildWhatsappUrl, categoryLabel, formatINR } from '../../shared/utils';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { AvailabilityBadge, OpticalImagePlaceholder, SampleBadge } from '../components/OpticalImage';

function ProductCard({ product }: { product: PublicProductDTO }) {
  const image = product.images[0];
  const hasDiscount = product.discountPaise > 0;
  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-navy-700/30 hover:shadow-md"
    >
      <div className="relative aspect-[5/4] overflow-hidden bg-[#eef0f3]">
        {image ? (
          <img
            src={image.url}
            alt={image.altText || product.name}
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
          {hasDiscount && (
            <span className="rounded-full bg-accent-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {product.discountLabel || 'Offer'}
            </span>
          )}
          {product.isSample && <SampleBadge />}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-navy-800">{product.brand}</span>
          <span>{categoryLabel(product.category)}</span>
        </div>
        <h3 className="mt-1 line-clamp-1 font-display text-base font-semibold text-slate-900 group-hover:text-accent-600">
          {product.name}
        </h3>
        {product.designModel && (
          <p className="mt-0.5 text-xs text-slate-500">Model: {product.designModel}</p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div>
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
          </div>
          <AvailabilityBadge availability={product.availability} />
        </div>
      </div>
    </Link>
  );
}

export function HomePage() {
  const { settings } = useStore();
  const [products, setProducts] = useState<PublicProductDTO[]>([]);
  const [promotions, setPromotions] = useState<PromotionDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ products: PublicProductDTO[] }>('/api/products?limit=24').catch(() => ({ products: [] })),
      apiFetch<{ promotions: PromotionDTO[] }>('/api/store/promotions').catch(() => ({ promotions: [] })),
    ]).then(([prodRes, promoRes]) => {
      if (!active) return;
      setProducts(prodRes.products ?? []);
      setPromotions(promoRes.promotions ?? []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const featured = products.filter((p) => p.featured).slice(0, 4);
  const newDesigns = products.filter((p) => p.isNewDesign).slice(0, 4);
  const displayFeatured = featured.length > 0 ? featured : products.slice(0, 4);
  const displayNew = newDesigns.length > 0 ? newDesigns : products.slice(0, 4);

  const whatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    `Hello ${settings.businessName}, I would like to enquire about eyewear or book a computerized eye check-up.`,
  );

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(56,189,248,0.18),_transparent_55%)]" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-sky-200">
              <MapPin className="h-3.5 w-3.5" />
              Chaheru Khusropur Link Road, Kapurthala, Punjab
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Clear Vision, Curated Eyewear at{' '}
              <span className="text-sky-300">{settings.businessName}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Explore spectacle frames, sunglasses, and contact lenses across Local frames, Ray-Ban, John Jacobs, Fastrack, and Titan—backed by in-store computerized eye testing.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/catalogue"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-6 py-3 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-sky-300"
              >
                Browse Catalogue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/eye-testing"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Eye className="h-4 w-4" />
                Computerized Eye Testing
              </Link>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Us
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                Shop Highlights
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <div className="flex items-start gap-3.5 rounded-2xl bg-navy-950/50 p-4">
                  <div className="rounded-xl bg-sky-400/15 p-2.5 text-sky-300">
                    <Eye className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-white">Computerized Eye Testing</div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Available in-store at Kapurthala. Call or message to confirm timing.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 rounded-2xl bg-navy-950/50 p-4">
                  <div className="rounded-xl bg-sky-400/15 p-2.5 text-sky-300">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-white">Staff Confirmation First</div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      We confirm exact availability, final price, and delivery before payment or travel.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5 rounded-2xl bg-navy-950/50 p-4">
                  <div className="rounded-xl bg-sky-400/15 p-2.5 text-sky-300">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-white">Opening Hours</div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {settings.openingHoursConfirmed && settings.openingHours.length > 0
                        ? 'See our Contact page for confirmed weekly hours.'
                        : 'Pending owner confirmation — please contact the shop before visiting.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Owner-confirmed notice bar */}
      <section className="border-b border-blue-100 bg-accent-50">
        <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-3 text-sm text-navy-900 sm:px-6 lg:px-8">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
          <p>{settings.confirmationNotice}</p>
        </div>
      </section>

      {/* Categories & Brands */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">Shop by Category</h2>
            <p className="mt-1 text-sm text-slate-600">Browse eyewear tailored to everyday clarity and sun protection.</p>
          </div>
          <Link to="/catalogue" className="inline-flex items-center gap-1 text-sm font-semibold text-accent-600 hover:text-navy-900">
            View full catalogue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              label: 'Spectacle Frames',
              desc: 'Everyday optical frames across classic and modern designs.',
              to: '/catalogue?category=spectacle_frames',
              icon: Glasses,
            },
            {
              label: 'Sunglasses',
              desc: 'Sun protection frames from leading optical and lifestyle brands.',
              to: '/catalogue?category=sunglasses',
              icon: Sun,
            },
            {
              label: 'Contact Lenses',
              desc: 'Ask our staff for pack availability and ordering assistance.',
              to: '/catalogue?category=contact_lenses',
              icon: Eye,
            },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.to}
                to={cat.to}
                className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-accent-500/40 hover:shadow-md"
              >
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent-50 text-navy-900 transition group-hover:bg-navy-900 group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-navy-900">{cat.label}</h3>
                <p className="mt-1 text-sm text-slate-600">{cat.desc}</p>
              </Link>
            );
          })}
        </div>

        {/* Brands row */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="text-center text-xs font-semibold uppercase tracking-widest text-slate-500">
            Brands Available at Khatter Optical
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {BUSINESS_DEFAULTS.brands.map((brand) => (
              <Link
                key={brand}
                to={`/catalogue?brand=${encodeURIComponent(brand)}`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-800 hover:bg-navy-900 hover:text-white"
              >
                {brand}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Owner-managed confirmed promotions ONLY */}
      {promotions.length > 0 && (
        <section className="bg-white py-12 border-y border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 text-accent-600">
              <Tag className="h-5 w-5" />
              <h2 className="font-display text-2xl font-bold text-navy-900">Current Offers</h2>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-6"
                >
                  <div className="flex items-center gap-2">
                    {promo.badgeText && (
                      <span className="rounded-full bg-accent-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        {promo.badgeText}
                      </span>
                    )}
                    {promo.isSample && <SampleBadge />}
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-navy-900">{promo.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-700">{promo.description}</p>
                  {promo.terms && <p className="mt-3 text-xs text-slate-500">Terms: {promo.terms}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Conditional Free Eye Check-up Offer (strictly hidden until owner confirms & enables!) */}
      {settings.freeEyeCheckupEnabled && settings.freeEyeCheckupTerms && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Store Offer
              </span>
              <h3 className="mt-1 font-display text-xl font-bold text-emerald-950">
                Complimentary Eye Check-up
              </h3>
              <p className="mt-1 text-sm text-emerald-900">{settings.freeEyeCheckupTerms}</p>
            </div>
            <Link
              to="/eye-testing"
              className="shrink-0 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Learn More
            </Link>
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">Featured Eyewear</h2>
            <p className="mt-1 text-sm text-slate-600">Hand-picked frames, sunglasses, and lenses.</p>
          </div>
          <Link to="/catalogue" className="text-sm font-semibold text-accent-600 hover:underline">
            See all
          </Link>
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : displayFeatured.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Glasses className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">Catalogue Being Updated</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              Our store owner has not published products yet. Contact Khatter Optical directly for current frames, sunglasses, and contact lenses—or sign in to the Staff Admin Panel to add products.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/contact" className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">
                Contact the Shop
              </Link>
              <Link to="/admin" className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Staff Admin Panel
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {displayFeatured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* New Designs */}
      {!loading && displayNew.length > 0 && newDesigns.length > 0 && (
        <section className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-accent-600" />
                <h2 className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">New Designs</h2>
              </div>
              <Link to="/catalogue?new=true" className="text-sm font-semibold text-accent-600 hover:underline">
                View new arrivals
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {displayNew.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
