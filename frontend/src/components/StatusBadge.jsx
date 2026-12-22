const STATUS_STYLES = {
  // Green
  AVAILABLE: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  RESOLVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  CHECKED_OUT: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',

  // Blue
  OCCUPIED: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  CHECKED_IN: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  ADMIN: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  STAFF: 'bg-blue-50 text-blue-700 ring-blue-600/20',

  // Amber
  CLEANING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  OPEN: 'bg-amber-50 text-amber-700 ring-amber-600/20',

  // Red
  MAINTENANCE: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  FAILED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  EXPIRED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  HIDDEN: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  INACTIVE: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  GUEST: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

const DOT_STYLES = {
  AVAILABLE: 'bg-emerald-500',
  CONFIRMED: 'bg-emerald-500',
  PAID: 'bg-emerald-500',
  RESOLVED: 'bg-emerald-500',
  ACTIVE: 'bg-emerald-500',
  APPROVED: 'bg-emerald-500',
  COMPLETED: 'bg-emerald-500',
  CHECKED_OUT: 'bg-emerald-500',
  OCCUPIED: 'bg-blue-500',
  CHECKED_IN: 'bg-blue-500',
  IN_PROGRESS: 'bg-blue-500',
  ADMIN: 'bg-indigo-500',
  STAFF: 'bg-blue-500',
  CLEANING: 'bg-amber-500',
  PENDING: 'bg-amber-500',
  OPEN: 'bg-amber-500',
  MAINTENANCE: 'bg-rose-500',
  CANCELLED: 'bg-rose-500',
  FAILED: 'bg-rose-500',
  EXPIRED: 'bg-rose-500',
  HIDDEN: 'bg-rose-500',
  INACTIVE: 'bg-slate-400',
  GUEST: 'bg-slate-400',
};

export default function StatusBadge({ status, label, showDot = true, className = '' }) {
  const normalized = String(status || 'UNKNOWN').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const style = STATUS_STYLES[normalized] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  const dot = DOT_STYLES[normalized] || 'bg-slate-400';
  const display =
    label ||
    String(status || 'Unknown')
      .replace(/[_-]+/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style} ${className}`}
    >
      {showDot ? <span className={`h-1.5 w-1.5 rounded-full ${dot}`} /> : null}
      {display}
    </span>
  );
}
