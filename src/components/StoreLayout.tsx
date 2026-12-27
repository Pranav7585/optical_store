import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Eye,
  ShoppingBag,
  Menu,
  X,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  ShieldCheck,
  User,
  Instagram,
  Facebook,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useCustomerAuth } from '../context/AuthContext';
import { buildWhatsappUrl } from '../../shared/utils';

export function StoreLayout({ children }: { children: ReactNode }) {
  const { settings, dbUnavailable } = useStore();
  const { count } = useCart();
  const { customer } = useCustomerAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const whatsappUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    `Hello ${settings.businessName}, I have an enquiry about eyewear / computerized eye testing.`,
  );

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/catalogue', label: 'Catalogue' },
    { to: '/eye-testing', label: 'Eye Testing' },
    { to: '/track-order', label: 'Track Order' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top info bar */}
      <div className="no-print bg-navy-950 text-xs text-slate-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="truncate">{settings.location}</span>
          </div>
          <div className="flex items-center gap-4">
            {settings.phone ? (
              <a href={`tel:${settings.phone}`} className="inline-flex items-center gap-1 hover:text-white">
                <Phone className="h-3 w-3" />
                {settings.phone}
              </a>
            ) : (
              <span className="text-slate-400">Shop phone: pending owner update</span>
            )}
            <Link to="/admin" className="hidden text-slate-300 underline-offset-2 hover:text-white hover:underline sm:inline">
              Staff Portal
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Eye className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-lg font-bold tracking-tight text-navy-900">
                {settings.businessName}
              </div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
                Kapurthala · Optical Care
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-accent-50 text-accent-600'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/account"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 sm:inline-flex"
            >
              <User className="h-4 w-4 text-slate-500" />
              <span>{customer ? customer.name.split(' ')[0] : 'Account'}</span>
            </Link>

            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-sm font-medium text-white hover:bg-navy-800"
              aria-label="Shopping cart"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {count > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-400 px-1.5 text-[11px] font-bold text-navy-950 tabular-nums">
                  {count}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-accent-50 text-accent-600' : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/account"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {customer ? `Account (${customer.name})` : 'Customer Account'}
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-50"
              >
                Staff Admin Portal
              </Link>
            </nav>
          </div>
        )}
      </header>

      {dbUnavailable && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Live catalogue API is currently unreachable. Run with <code className="font-mono font-semibold">netlify dev</code> and ensure Netlify Database is initialized.
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Floating WhatsApp Enquiry Button (only links out when owner has configured the number) */}
      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="no-print fixed right-5 bottom-5 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-700"
          aria-label="WhatsApp Enquiry"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">WhatsApp Enquiry</span>
        </a>
      )}

      {/* Footer */}
      <footer className="no-print mt-16 border-t border-slate-200 bg-navy-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sky-400">
                <Eye className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold text-white">{settings.businessName}</span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              {settings.location}
            </p>
            <p className="mt-3 max-w-md text-xs text-slate-400">
              Spectacle frames, sunglasses, contact lenses, and computerized eye testing. All orders require shop confirmation of availability, final price, and delivery details before payment or travel.
            </p>

            {/* Social links: strictly rendered only when owner provides valid URLs */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {settings.instagramUrl ? (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  <Instagram className="h-4 w-4" />
                  Instagram
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-400">
                  <Instagram className="h-4 w-4" />
                  Instagram (link pending)
                </span>
              )}
              {settings.facebookUrl ? (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  <Facebook className="h-4 w-4" />
                  Facebook
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-400">
                  <Facebook className="h-4 w-4" />
                  Facebook (link pending)
                </span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Explore</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/catalogue?category=spectacle_frames" className="hover:text-white">Spectacle Frames</Link></li>
              <li><Link to="/catalogue?category=sunglasses" className="hover:text-white">Sunglasses</Link></li>
              <li><Link to="/catalogue?category=contact_lenses" className="hover:text-white">Contact Lenses</Link></li>
              <li><Link to="/eye-testing" className="hover:text-white">Computerized Eye Testing</Link></li>
              <li><Link to="/track-order" className="hover:text-white">Order Status Lookup</Link></li>
              <li><Link to="/privacy" className="hover:text-white">Privacy &amp; Consent</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Store Contact</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <span>{settings.phone || 'Not yet published by owner'}</span>
              </li>
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <span>{settings.email || 'Not yet published by owner'}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <Link to="/admin" className="hover:text-white">Staff Admin Panel</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} {settings.businessName}. All rights reserved.</span>
            <span>All prices in INR. Availability subject to store confirmation.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
