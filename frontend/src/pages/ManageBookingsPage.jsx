import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  IndianRupee,
  Loader2,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import bookingsApi from '../api/bookingsApi.js';
import paymentsApi from '../api/paymentsApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import InvoiceDownloadButton from '../components/InvoiceDownloadButton.jsx';
import { formatDate, formatINR } from '../utils/pricing.js';

export default function ManageBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [extraCharges, setExtraCharges] = useState('0');
  const [extraNotes, setExtraNotes] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);

  const [offlineTarget, setOfflineTarget] = useState(null);
  const [offlineMethod, setOfflineMethod] = useState('CASH');
  const [offlineRef, setOfflineRef] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsApi.getBookings();
      setBookings(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filtered = bookings.filter((b) => {
    const matchesStatus =
      !statusFilter || String(b.status || '').toUpperCase() === statusFilter;
    const hay = `${b.booking_reference || ''} ${b.id} ${b.guest_name || ''} ${
      b.guest?.full_name || ''
    } ${b.guest_email || ''} ${b.room?.room_number || ''}`.toLowerCase();
    return matchesStatus && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const handleCheckIn = async (booking) => {
    setBusyId(booking.id);
    try {
      await bookingsApi.checkIn(booking.id);
      toast.success(`Checked in booking #${booking.id}! Room marked OCCUPIED.`);
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Check-in failed.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCheckOut = async (e) => {
    e.preventDefault();
    if (!checkoutTarget) return;
    setCheckingOut(true);
    try {
      await bookingsApi.checkOut(checkoutTarget.id, {
        extra_charges: Number(extraCharges || 0),
        notes: extraNotes.trim() || undefined,
      });
      toast.success('Check-out completed! Invoice finalized & room marked CLEANING.');
      setCheckoutTarget(null);
      setExtraCharges('0');
      setExtraNotes('');
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Check-out failed.'));
    } finally {
      setCheckingOut(false);
    }
  };

  const handleOfflinePayment = async (e) => {
    e.preventDefault();
    if (!offlineTarget) return;
    setRecordingPay(true);
    try {
      await paymentsApi.recordOfflinePayment({
        booking_id: offlineTarget.id,
        method: offlineMethod,
        reference: offlineRef.trim() || undefined,
      });
      toast.success('Offline payment recorded! Booking confirmed & invoice generated.');
      setOfflineTarget(null);
      setOfflineRef('');
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record offline payment.'));
    } finally {
      setRecordingPay(false);
    }
  };

  const columns = [
    {
      label: 'Reference',
      render: (b) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-900">
            {b.booking_reference || `#BK-${b.id}`}
          </p>
          <p className="text-xs text-slate-500">
            Room {b.room?.room_number || b.room_number || b.room_id}
          </p>
        </div>
      ),
    },
    {
      label: 'Guest',
      render: (b) => (
        <div>
          <p className="text-sm font-medium text-slate-900">
            {b.guest_name || b.guest?.full_name || 'Guest'}
          </p>
          <p className="text-xs text-slate-500">{b.guest_email || b.guest?.email || '—'}</p>
        </div>
      ),
    },
    {
      label: 'Stay Dates',
      render: (b) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{formatDate(b.check_in)}</p>
          <p className="text-slate-500">to {formatDate(b.check_out)}</p>
        </div>
      ),
    },
    {
      label: 'Total',
      render: (b) => (
        <span className="font-semibold text-slate-900">{formatINR(b.total_amount)}</span>
      ),
    },
    {
      label: 'Status',
      render: (b) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={b.status} />
          {b.payment_status ? <StatusBadge status={b.payment_status} /> : null}
        </div>
      ),
    },
    {
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (b) => {
        const status = String(b.status || '').toUpperCase();
        const invoiceId = b.invoice_id || b.invoice?.id;
        const invoiceNumber = b.invoice_number || b.invoice?.invoice_number;

        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {status === 'PENDING' ? (
              <button
                type="button"
                onClick={() => {
                  setOfflineTarget(b);
                  setOfflineMethod('CASH');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <IndianRupee className="h-3.5 w-3.5" />
                Record Paid
              </button>
            ) : null}

            {status === 'CONFIRMED' ? (
              <button
                type="button"
                disabled={busyId === b.id}
                onClick={() => handleCheckIn(b)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {busyId === b.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogIn className="h-3.5 w-3.5" />
                )}
                Check-In
              </button>
            ) : null}

            {status === 'CHECKED_IN' ? (
              <button
                type="button"
                onClick={() => {
                  setCheckoutTarget(b);
                  setExtraCharges(String(b.extra_charges || 0));
                  setExtraNotes('');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Check-Out
              </button>
            ) : null}

            {invoiceId ? (
              <InvoiceDownloadButton
                invoiceId={invoiceId}
                invoiceNumber={invoiceNumber}
                label="PDF"
              />
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Manage Bookings</h2>
        <p className="text-sm text-slate-500">
          Handle guest check-ins, check-outs with room-service charges, and cash/POS payments.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search booking ref, guest, or room..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Booking Statuses"
        filterOptions={[
          { value: 'PENDING', label: 'Pending' },
          { value: 'CONFIRMED', label: 'Confirmed' },
          { value: 'CHECKED_IN', label: 'Checked In' },
          { value: 'CHECKED_OUT', label: 'Checked Out' },
          { value: 'CANCELLED', label: 'Cancelled' },
        ]}
        emptyTitle="No bookings found"
      />

      {/* Check-Out Modal */}
      {checkoutTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Check-Out & Finalize Bill</h3>
                <p className="text-xs text-slate-500">
                  Booking {checkoutTarget.booking_reference || `#BK-${checkoutTarget.id}`} · Room{' '}
                  {checkoutTarget.room?.room_number || checkoutTarget.room_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckOut} className="mt-5 space-y-4">
              <div>
                <label className="label-text">Extra Room-Service Charges (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={extraCharges}
                  onChange={(e) => setExtraCharges(e.target.value)}
                  className="input-field"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Includes dining, laundry, minibar, or late check-out fees. Added to the final invoice.
                </p>
              </div>
              <div>
                <label className="label-text">Check-Out Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="e.g. Room service dinner + express laundry"
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={checkingOut} className="btn-primary">
                  {checkingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Complete Check-Out
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Offline Payment Modal */}
      {offlineTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Record Offline Payment</h3>
                <p className="text-xs text-slate-500">
                  Booking {offlineTarget.booking_reference || `#BK-${offlineTarget.id}`} · Due{' '}
                  <strong>{formatINR(offlineTarget.total_amount)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOfflineTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleOfflinePayment} className="mt-5 space-y-4">
              <div>
                <label className="label-text">Payment Method</label>
                <select
                  value={offlineMethod}
                  onChange={(e) => setOfflineMethod(e.target.value)}
                  className="input-field"
                >
                  <option value="CASH">Cash at Front Desk</option>
                  <option value="CARD_POS">Card POS Machine</option>
                  <option value="UPI_DESK">Desk UPI</option>
                </select>
              </div>

              <div>
                <label className="label-text">Receipt / Transaction Ref (Optional)</label>
                <input
                  type="text"
                  value={offlineRef}
                  onChange={(e) => setOfflineRef(e.target.value)}
                  placeholder="e.g. POS-88412"
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setOfflineTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={recordingPay} className="btn-primary">
                  {recordingPay ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Mark Paid & Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
