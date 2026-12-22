import { Inbox, Search } from 'lucide-react';
import LoadingSpinner from './LoadingSpinner.jsx';

export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  searchValue = '',
  onSearchChange = null,
  searchPlaceholder = 'Search...',
  filterValue = '',
  onFilterChange = null,
  filterOptions = [],
  filterLabel = 'All Statuses',
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  actions = null,
  rowKey = (row, idx) => row?.id ?? idx,
}) {
  return (
    <div className="card overflow-hidden">
      {onSearchChange || onFilterChange || actions ? (
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            {onSearchChange ? (
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="input-field py-2 pl-9"
                />
              </div>
            ) : null}

            {onFilterChange && filterOptions.length > 0 ? (
              <select
                value={filterValue}
                onChange={(e) => onFilterChange(e.target.value)}
                className="input-field w-full py-2 sm:w-48"
              >
                <option value="">{filterLabel}</option>
                {filterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}

      {loading ? (
        <LoadingSpinner label="Fetching records..." />
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <Inbox className="h-6 w-6" />
          </span>
          <h3 className="mt-3 text-sm font-semibold text-slate-900">{emptyTitle}</h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500">{emptyDescription}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key || col.label}
                    className={`whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${
                      col.headerClassName || ''
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {data.map((row, idx) => (
                <tr key={rowKey(row, idx)} className="transition hover:bg-slate-50/80">
                  {columns.map((col) => (
                    <td
                      key={col.key || col.label}
                      className={`px-4 py-3.5 text-slate-700 ${col.className || ''}`}
                    >
                      {col.render ? col.render(row, idx) : row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
