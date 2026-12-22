import { useCallback, useEffect, useState } from 'react';
import { Check, EyeOff, Loader2, MessageSquareReply, X } from 'lucide-react';
import toast from 'react-hot-toast';
import reviewsApi from '../api/reviewsApi.js';
import { getErrorMessage } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import StarRating from '../components/StarRating.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate } from '../utils/pricing.js';

export default function ManageReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');

  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewsApi.getAllReviews();
      setReviews(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load reviews.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleModerate = async (review, approve) => {
    try {
      await reviewsApi.moderateReview(review.id, {
        is_approved: approve,
        status: approve ? 'APPROVED' : 'HIDDEN',
      });
      toast.success(approve ? 'Review approved & published.' : 'Review hidden from public view.');
      await loadReviews();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to moderate review.'));
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyTarget || !replyText.trim()) return;
    setSavingReply(true);
    try {
      await reviewsApi.replyToReview(replyTarget.id, replyText.trim());
      toast.success('Official hotel reply posted!');
      setReplyTarget(null);
      setReplyText('');
      await loadReviews();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not post reply.'));
    } finally {
      setSavingReply(false);
    }
  };

  const filtered = reviews.filter((r) => {
    const derived = String(r.status || (r.is_approved === false ? 'HIDDEN' : 'APPROVED')).toUpperCase();
    const matchStatus = !statusFilter || derived === statusFilter;
    const matchRating = !ratingFilter || Number(r.rating) === Number(ratingFilter);
    const hay = `${r.guest_name || ''} ${r.room_name || ''} ${r.comment || ''}`.toLowerCase();
    return matchStatus && matchRating && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const columns = [
    {
      label: 'Guest & Room',
      render: (r) => (
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {r.guest_name || r.user?.full_name || 'Guest'}
          </p>
          <p className="text-xs text-slate-500">
            {r.room_name || `Room #${r.room_id}`} · {formatDate(r.created_at)}
          </p>
        </div>
      ),
    },
    {
      label: 'Rating',
      render: (r) => <StarRating value={r.rating} readOnly size="sm" showValue />,
    },
    {
      label: 'Feedback',
      render: (r) => (
        <div className="max-w-md text-xs">
          {r.title ? <p className="font-semibold text-slate-800">{r.title}</p> : null}
          <p className="line-clamp-2 text-slate-600">{r.comment}</p>
          {r.hotel_reply ? (
            <p className="mt-1 font-medium text-indigo-600">Reply posted</p>
          ) : null}
        </div>
      ),
    },
    {
      label: 'Status',
      render: (r) => (
        <StatusBadge status={r.status || (r.is_approved === false ? 'HIDDEN' : 'APPROVED')} />
      ),
    },
    {
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (r) => {
        const isHidden =
          String(r.status || '').toUpperCase() === 'HIDDEN' || r.is_approved === false;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setReplyTarget(r);
                setReplyText(r.hotel_reply || '');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <MessageSquareReply className="h-3.5 w-3.5" />
              Reply
            </button>
            {isHidden ? (
              <button
                type="button"
                onClick={() => handleModerate(r, true)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleModerate(r, false)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <EyeOff className="h-3.5 w-3.5" />
                Hide
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Guest Reviews Moderation</h2>
        <p className="text-sm text-slate-500">
          Approve or hide reviews and publish official hotel management replies.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search guest, room, or review text..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Statuses"
        filterOptions={[
          { value: 'APPROVED', label: 'Approved' },
          { value: 'PENDING', label: 'Pending' },
          { value: 'HIDDEN', label: 'Hidden' },
        ]}
        actions={
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="input-field w-36 py-2"
          >
            <option value="">All Ratings</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} Stars
              </option>
            ))}
          </select>
        }
        emptyTitle="No reviews found"
      />

      {replyTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Post Official Hotel Reply</h3>
                <p className="text-xs text-slate-500">
                  Replying to {replyTarget.guest_name || 'Guest'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
              <StarRating value={replyTarget.rating} readOnly size="sm" />
              <p className="mt-1.5">{replyTarget.comment}</p>
            </div>

            <form onSubmit={handleSendReply} className="mt-4 space-y-4">
              <div>
                <label className="label-text">Management Response</label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Thank you for staying with us! We look forward to welcoming you again."
                  className="input-field"
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingReply} className="btn-primary">
                  {savingReply ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Publish Reply
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
