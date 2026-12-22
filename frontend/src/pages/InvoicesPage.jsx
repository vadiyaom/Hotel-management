import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import invoicesApi from '../api/invoicesApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import InvoiceDownloadButton from '../components/InvoiceDownloadButton.jsx';
import { formatDate, formatINR } from '../utils/pricing.js';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.getInvoices();
      setInvoices(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load invoices.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filtered = invoices.filter((inv) => {
    const matchStatus = !statusFilter || String(inv.status || '').toUpperCase() === statusFilter;
    const hay = `${inv.invoice_number || ''} ${inv.booking_reference || ''} ${
      inv.guest_name || ''
    } ${inv.payment_method || ''}`.toLowerCase();
    return matchStatus && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const columns = [
    {
      label: 'Invoice #',
      render: (inv) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-900">
            {inv.invoice_number || `INV-${inv.id}`}
          </p>
          <p className="text-[11px] text-slate-500">
            {formatDate(inv.issued_at || inv.created_at)}
          </p>
        </div>
      ),
    },
    {
      label: 'Guest',
      render: (inv) => (
        <span className="text-sm font-medium text-slate-800">
          {inv.guest_name || inv.booking?.guest?.full_name || 'Guest'}
        </span>
      ),
    },
    {
      label: 'Subtotal',
      render: (inv) => formatINR(inv.subtotal ?? 0),
    },
    {
      label: 'Discount',
      render: (inv) =>
        Number(inv.discount_amount ?? inv.discount ?? 0) > 0 ? (
          <span className="font-medium text-emerald-700">
            −{formatINR(inv.discount_amount ?? inv.discount)}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      label: 'GST (12%)',
      render: (inv) => formatINR(inv.tax_amount ?? inv.gst_amount ?? 0),
    },
    {
      label: 'Grand Total',
      render: (inv) => (
        <span className="font-bold text-slate-900">{formatINR(inv.total_amount ?? 0)}</span>
      ),
    },
    {
      label: 'Method',
      render: (inv) => (
        <div>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {inv.payment_method || inv.payment?.method || 'ONLINE'}
          </span>
          {inv.method_detail ? (
            <p className="mt-1 text-[11px] text-slate-500">{inv.method_detail}</p>
          ) : null}
        </div>
      ),
    },
    {
      label: 'Status',
      render: (inv) => <StatusBadge status={inv.status || 'PENDING'} />,
    },
    {
      label: 'PDF',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (inv) => (
        <InvoiceDownloadButton
          invoiceId={inv.id}
          invoiceNumber={inv.invoice_number}
          label="PDF"
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Invoices & Billing</h2>
        <p className="text-sm text-slate-500">
          Filter paid and pending tax invoices and download verified ReportLab PDFs.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search invoice #, guest, or method..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Payment Statuses"
        filterOptions={[
          { value: 'PAID', label: 'Paid' },
          { value: 'PENDING', label: 'Pending' },
        ]}
        emptyTitle="No invoices generated yet"
      />
    </div>
  );
}
