import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  CreditCard,
  Loader2,
  MessageSquarePlus,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import bookingsApi from '../api/bookingsApi.js';
import reviewsApi from '../api/reviewsApi.js';
import { getErrorMessage } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import InvoiceDownloadButton from '../components/InvoiceDownloadButton.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import StarRating from '../components/StarRating.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatDate, formatINR } from '../utils/pricing.js';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsApi.getBookings({ mine: true });
      setBookings(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filtered = statusFilter
    ? bookings.filter((b) => String(b.status).toUpperCase() === statusFilter)
    : bookings;

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await bookingsApi.cancelBooking(cancelTarget.id);
      toast.success('Booking cancelled.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  const openReviewModal = (booking) => {
    setReviewTarget(booking);
    setReviewForm({ rating: 5, title: '', comment: '' });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (reviewForm.comment.trim().length < 10) {
      toast.error('Please write at least 10 characters in your review.');
      return;
    }
    setSubmittingReview(true);
    try {
      await reviewsApi.createReview({
        booking_id: reviewTarget.id,
        room_id: reviewTarget.room_id || reviewTarget.room?.id,
        rating: reviewForm.rating,
        title: reviewForm.title.trim() || undefined,
        comment: reviewForm.comment.trim(),
      });
      toast.success('Thank you! Your verified review has been submitted.');
      setReviewTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My Bookings</h2>
          <p className="text-sm text-slate-500">
            Track upcoming stays, complete pending payments, download invoices, and review checked-out stays.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-44 py-2"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CHECKED_IN">Checked In</option>
            <option value="CHECKED_OUT">Checked Out</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <Link to="/rooms" className="btn-primary shrink-0 py-2">
            <CalendarPlus className="h-4 w-4" />
            Book Room
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your reservations..." />
      ) : filtered.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-slate-900">No bookings found</h3>
          <p className="mt-1 text-sm text-slate-500">
            {statusFilter
              ? 'No reservations match this status filter.'
              : 'Ready for a getaway? Explore our rooms and reserve in minutes.'}
          </p>
          <Link to="/rooms" className="btn-primary mt-5 inline-flex">
            Browse Available Rooms
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const status = String(booking.status || '').toUpperCase();
            const invoiceId = booking.invoice_id || booking.invoice?.id;
            const invoiceNumber = booking.invoice_number || booking.invoice?.invoice_number;
            const roomLabel =
              booking.room_title ||
              booking.room?.room_type?.name ||
              (booking.room?.room_number ? `Room ${booking.room.room_number}` : `Room #${booking.room_id}`);
            const hasReviewed = Boolean(booking.has_review || booking.review_id);

            return (
              <div key={booking.id} className="card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {booking.booking_reference || `#BK-${booking.id}`}
                      </span>
                      <StatusBadge status={status} />
                      {booking.payment_status ? (
                        <StatusBadge status={booking.payment_status} />
                      ) : null}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{roomLabel}</h3>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                      <span>
                        Check-In: <strong className="text-slate-800">{formatDate(booking.check_in)}</strong>
                      </span>
                      <span>
                        Check-Out: <strong className="text-slate-800">{formatDate(booking.check_out)}</strong>
                      </span>
                      <span>
                        Guests: <strong className="text-slate-800">{booking.num_guests ?? 1}</strong>
                      </span>
                      <span>
                        Total:{' '}
                        <strong className="text-indigo-700">
                          {formatINR(booking.total_amount)}
                        </strong>
                      </span>
                      {booking.method_detail ? (
                        <span>
                          Paid via:{' '}
                          <strong className="text-emerald-700">{booking.method_detail}</strong>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {status === 'PENDING' ? (
                      <>
                        <Link
                          to={`/guest/checkout/${booking.id}`}
                          className="btn-primary px-3.5 py-1.5 text-xs"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay Now
                        </Link>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(booking)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </>
                    ) : null}

                    {invoiceId ? (
                      <InvoiceDownloadButton
                        invoiceId={invoiceId}
                        invoiceNumber={invoiceNumber}
                      />
                    ) : null}

                    {status === 'CHECKED_OUT' && !hasReviewed ? (
                      <button
                        type="button"
                        onClick={() => openReviewModal(booking)}
                        className="btn-secondary border-indigo-200 px-3 py-1.5 text-xs text-indigo-700 hover:bg-indigo-50"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Write a Review
                      </button>
                    ) : null}

                    {status === 'CHECKED_OUT' && hasReviewed ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Reviewed
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Confirmation */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Pending Booking"
        message={`Are you sure you want to cancel booking ${
          cancelTarget?.booking_reference || `#BK-${cancelTarget?.id}`
        }? This releases the room dates immediately.`}
        confirmText="Yes, Cancel Booking"
        loading={cancelling}
        onConfirm={handleCancelBooking}
        onCancel={() => setCancelTarget(null)}
      />

      {/* Write a Review Modal */}
      {reviewTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Share Your Experience</h3>
                <p className="text-xs text-slate-500">
                  Verified stay review for{' '}
                  {reviewTarget.room_title ||
                    reviewTarget.room?.room_type?.name ||
                    `Booking #${reviewTarget.id}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="mt-5 space-y-4">
              <div>
                <label className="label-text">Overall Rating</label>
                <StarRating
                  value={reviewForm.rating}
                  onChange={(r) => setReviewForm((p) => ({ ...p, rating: r }))}
                  size="lg"
                />
              </div>

              <div>
                <label className="label-text">Review Headline (Optional)</label>
                <input
                  type="text"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Spotless suite and warm hospitality!"
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Your Review *</label>
                <textarea
                  rows={4}
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
                  placeholder="Tell future guests about cleanliness, location, breakfast, and service..."
                  className="input-field"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submittingReview} className="btn-primary">
                  {submittingReview ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
