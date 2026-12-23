import { Link, NavLink } from 'react-router-dom';
import {
  BedDouble,
  Bot,
  Building2,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessageSquareHeart,
  Sparkles,
  Tag,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const GUEST_LINKS = [
  { to: '/guest/bookings', label: 'My Bookings', icon: CalendarCheck2 },
  { to: '/guest/reviews', label: 'My Reviews', icon: MessageSquareHeart },
  { to: '/guest/support', label: 'Support Tickets', icon: LifeBuoy },
  { to: '/guest/profile', label: 'Profile & GSTIN', icon: UserCircle2 },
];

const STAFF_ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck2 },
  { to: '/admin/rooms', label: 'Rooms', icon: BedDouble },
  { to: '/admin/housekeeping', label: 'Housekeeping', icon: Sparkles },
  { to: '/admin/invoices', label: 'Invoices', icon: FileText },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquareHeart },
  { to: '/admin/support', label: 'Support Inbox', icon: LifeBuoy },
  { to: '/admin/coupons', label: 'Coupons', icon: Tag, adminOnly: true },
  { to: '/admin/chat-logs', label: 'AI Chat Logs', icon: Bot, adminOnly: true },
  { to: '/admin/users', label: 'Users & Staff', icon: Users, adminOnly: true },
];

export default function DashboardSidebar({
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
}) {
  const { isAdmin, isStaff, logout } = useAuth();
  const canAccessAdmin = isAdmin || isStaff;

  const adminItems = STAFF_ADMIN_LINKS.filter((item) => !item.adminOnly || isAdmin);

  const renderLink = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onCloseMobile}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
            isActive
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`
        }
      >
        <Icon className="h-[18px] w-[18px] shrink-0" />
        <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
      </NavLink>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <span
            className={`truncate text-base font-bold tracking-tight text-slate-900 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            Aurelia Grand
          </span>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {canAccessAdmin ? (
          <div>
            <p
              className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
              Hotel Operations
            </p>
            <div className="space-y-1">{adminItems.map(renderLink)}</div>
          </div>
        ) : null}

        <div>
          <p
            className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            Guest Portal
          </p>
          <div className="space-y-1">{GUEST_LINKS.map(renderLink)}</div>
        </div>
      </nav>

      <div className="border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={logout}
          title={collapsed ? 'Sign Out' : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          <span className={collapsed ? 'lg:hidden' : ''}>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile slide-out drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] border-r border-slate-200 shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      ) : null}
    </>
  );
}
