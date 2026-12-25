import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  CreditCard,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  ShieldCheck,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRoleLabel } from '../utils/formatters';

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['central_admin', 'hostel_admin', 'mess_manager', 'student'],
  },
  {
    to: '/hostels',
    label: 'Hostels & Messes',
    icon: Building2,
    roles: ['central_admin', 'hostel_admin'],
  },
  {
    to: '/students',
    label: 'Students',
    icon: Users,
    roles: ['central_admin', 'hostel_admin', 'mess_manager'],
  },
  {
    to: '/menus',
    label: 'Weekly Menu',
    icon: CalendarDays,
    roles: ['central_admin', 'hostel_admin', 'mess_manager', 'student'],
  },
  {
    to: '/meals',
    label: 'Daily Meals',
    icon: UtensilsCrossed,
    roles: ['central_admin', 'hostel_admin', 'mess_manager', 'student'],
  },
  {
    to: '/inventory',
    label: 'Inventory',
    icon: Package,
    roles: ['central_admin', 'hostel_admin', 'mess_manager'],
  },
  {
    to: '/expenses',
    label: 'Expenses',
    icon: Receipt,
    roles: ['central_admin', 'hostel_admin', 'mess_manager'],
  },
  {
    to: '/billing',
    label: 'Billing & Dues',
    icon: CreditCard,
    roles: ['central_admin', 'hostel_admin', 'student'],
  },
  {
    to: '/payments',
    label: 'Payments & Ledger',
    icon: Wallet,
    roles: ['central_admin', 'hostel_admin', 'student'],
  },
  {
    to: '/reports',
    label: 'Financial Reports',
    icon: FileBarChart2,
    roles: ['central_admin', 'hostel_admin'],
  },
  {
    to: '/staff',
    label: 'Staff Accounts',
    icon: ShieldCheck,
    roles: ['central_admin', 'hostel_admin'],
  },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleLinks = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  const scopeLabel =
    user?.role === 'central_admin'
      ? 'All Hostels'
      : [user?.hostelId?.code, user?.messId?.code].filter(Boolean).join(' / ') ||
        'Scoped';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = () => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {visibleLinks.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              Smart Hostel Mess
            </p>
            <p className="truncate text-xs text-slate-500">{scopeLabel}</p>
          </div>
        </div>
        {renderNavLinks()}
        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 rounded-xl bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user?.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {formatRoleLabel(user?.role)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                  <Building2 className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  Smart Hostel Mess
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks()}
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-indigo-700 sm:text-base">
                {user?.role === 'central_admin'
                  ? 'All Hostels & Messes'
                  : [user?.messId?.name, user?.hostelId?.name]
                      .filter(Boolean)
                      .join(', ') || 'Smart Hostel Mess'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              {(user?.fullName || 'U')
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-tight text-slate-900">
                {user?.fullName}
              </p>
              <p className="text-[11px] leading-tight text-slate-500">
                {formatRoleLabel(user?.role)}
              </p>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
