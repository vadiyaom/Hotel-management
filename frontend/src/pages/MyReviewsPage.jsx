import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CornerDownRight, Edit3, Loader2, MessageSquareHeart, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import reviewsApi from '../api/reviewsApi.js';
import { getErrorMessage } from '../api/client.js';
import StarRating from '../components/StarRating.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatDate } from '../utils/pricing.js';

export default function MyReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ rating: 5, title: '', comment: '' });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewsApi.getMyReviews();
      setReviews(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to load your reviews.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (review) => {
    setEditTarget(review);
    setEditForm({
      rating: review.rating || 5,
      title: review.title || '',
      comment: review.comment || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await reviewsApi.updateReview(editTarget.id, {
        rating: editForm.rating,
        title: editForm.title.trim() || undefined,
        comment: editForm.comment.trim(),
      });
      toast.success('Review updated!');
      setEditTarget(null);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update review.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await reviewsApi.deleteReview(deleteTarget.id);
      toast.success('Review deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete review.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">My Reviews</h2>
        <p className="text-sm text-slate-500">
          Manage the feedback you shared on completed stays.
        </p>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your reviews..." />
      ) : reviews.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <MessageSquareHeart className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            You haven&apos;t posted any reviews yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            After checking out of a stay, visit My Bookings to share your review.
          </p>
          <Link to="/guest/bookings" className="btn-primary mt-5 inline-flex">
            Go to My Bookings
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reviews.map((rev) => (
            <div key={rev.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {rev.room_name || rev.room_title || `Room #${rev.room_id}`}
                  </p>
                  <p className="text-xs text-slate-500">{formatDate(rev.created_at)}</p>
                </div>
                <StatusBadge status={rev.status || (rev.is_approved === false ? 'HIDDEN' : 'APPROVED')} />
              </div>

              <div className="mt-3">
                <StarRating value={rev.rating} readOnly size="sm" showValue />
              </div>
              {rev.title ? (
                <h4 className="mt-2 text-sm font-semibold text-slate-800">{rev.title}</h4>
              ) : null}
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{rev.comment}</p>

              {rev.hotel_reply ? (
                <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3">
                  <p className="flex items-center gap-1 text-xs font-semibold text-indigo-700">
                    <CornerDownRight className="h-3.5 w-3.5" />
                    Official Hotel Reply
                  </p>
                  <p className="mt-1 text-xs text-slate-700">{rev.hotel_reply}</p>
                </div>
              ) : null}

              <div className="mt-auto flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(rev)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(rev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit Review</h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="label-text">Rating</label>
                <StarRating
                  value={editForm.rating}
                  onChange={(r) => setEditForm((p) => ({ ...p, rating: r }))}
                  size="lg"
                />
              </div>
              <div>
                <label className="label-text">Headline</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Comment</label>
                <textarea
                  rows={4}
                  value={editForm.comment}
                  onChange={(e) => setEditForm((p) => ({ ...p, comment: e.target.value }))}
                  className="input-field"
                  required
                />
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Review"
        message="This will permanently remove your review from the room page. Continue?"
        confirmText="Delete Review"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
