import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Glasses,
  Boxes,
  ShoppingCart,
  Truck,
  Users,
  Megaphone,
  MessageSquare,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Eye,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useStaffAuth } from '../context/AuthContext';

export function AdminLayout({ title, subtitle, actions, children }: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { staff, logout } = useStaffAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: 'Orders & Billing', icon: ShoppingCart },
    { to: '/admin/products', label: 'Products & Variants', icon: Glasses },
    { to: '/admin/inventory', label: 'Inventory Log', icon: Boxes },
    { to: '/admin/deliveries', label: 'Deliveries', icon: Truck },
    { to: '/admin/customers', label: 'Customers & Loyalty', icon: Users },
    { to: '/admin/promotions', label: 'Promotions', icon: Megaphone },
    { to: '/admin/enquiries', label: 'Enquiries', icon: MessageSquare },
    { to: '/admin/reports', label: 'Reports & CSV', icon: BarChart3 },
    { to: '/admin/audit', label: 'Audit History', icon: ShieldCheck },
    { to: '/admin/settings', label: 'Account & Settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-950 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/admin" className="flex items-center gap-2.5" onClick={() => setDrawerOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 text-navy-950">
            <Eye className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-bold text-white">Khatter Optical</div>
            <div className="text-[10px] uppercase tracking-wider text-sky-300">Admin Console</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-sky-500/20 text-white ring-1 ring-inset ring-sky-400/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 text-sky-300/80" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-3">
        <Link
          to="/"
          target="_blank"
          className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
        >
          <span>View Storefront</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
        </Link>

        {staff && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              to="/admin/settings"
              onClick={() => setDrawerOpen(false)}
              className="min-w-0 rounded-lg px-1 py-0.5 hover:bg-white/5"
              title="Change User ID or password"
            >
              <div className="truncate text-sm font-medium text-white">{staff.name}</div>
              <div className="text-[11px] uppercase tracking-wider text-sky-300">{staff.role} · Edit ID/Pass</div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-navy-900 sm:text-xl">{title}</h1>
              {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
