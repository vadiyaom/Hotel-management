import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { ExternalLink, LogOut, Menu } from 'lucide-react';
import DashboardSidebar from '../components/DashboardSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../utils/pricing.js';

const TITLE_MAP = {
  '/guest/bookings': 'My Bookings',
  '/guest/my-bookings': 'My Bookings',
  '/guest/payment-result': 'Payment Summary',
  '/guest/reviews': 'My Reviews',
  '/guest/support': 'My Support Tickets',
  '/guest/profile': 'Profile & GSTIN',
  '/admin': 'Analytics Dashboard',
  '/admin/rooms': 'Manage Rooms',
  '/admin/bookings': 'Manage Bookings',
  '/admin/housekeeping': 'Housekeeping Board',
  '/admin/invoices': 'Invoices & Billing',
  '/admin/coupons': 'Manage Coupons',
  '/admin/reviews': 'Review Moderation',
  '/admin/support': 'Support Tickets Inbox',
  '/admin/chat-logs': 'AI Chat Logs',
  '/admin/users': 'Users & Staff',
};

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { user, role, logout } = useAuth();
  const location = useLocation();

  const pageTitle = location.pathname.startsWith('/guest/checkout')
    ? 'Booking Checkout'
    : TITLE_MAP[location.pathname] || 'Portal';

  return (
    <div className="flex min-h-screen bg-slate-50">
      <DashboardSidebar
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-900 sm:text-lg">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public Site
            </Link>

            <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                {getInitials(user?.full_name || user?.email)}
              </span>
              <div className="hidden text-left leading-tight sm:block">
                <p className="text-xs font-semibold text-slate-800">
                  {user?.full_name || user?.email}
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wide text-indigo-600">
                  {role === 'staff' ? 'Receptionist / Staff' : role || 'guest'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
