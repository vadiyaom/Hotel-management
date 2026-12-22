import { BadgeCheck, CornerDownRight } from 'lucide-react';
import StarRating from './StarRating.jsx';
import { formatDate, getInitials } from '../utils/pricing.js';

export default function ReviewCard({ review }) {
  const author = review?.guest_name || review?.user?.full_name || 'Verified Guest';
  const roomLabel =
    review?.room_name ||
    review?.room_title ||
    (review?.room_number ? `Room ${review.room_number}` : review?.room_type_name || 'Aurelia Stay');
  const reply = review?.hotel_reply || review?.reply;

  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
            {getInitials(author)}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-semibold text-slate-900">{author}</p>
              {review?.is_verified !== false ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <BadgeCheck className="h-3 w-3" />
                  Verified Stay
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500">
              {roomLabel} · {formatDate(review?.created_at || review?.stay_date)}
            </p>
          </div>
        </div>
        <StarRating value={review?.rating || 0} readOnly size="sm" />
      </div>

      {review?.title ? (
        <h4 className="mt-3 text-sm font-semibold text-slate-900">{review.title}</h4>
      ) : null}

      <p className="mt-2 text-sm leading-relaxed text-slate-600">{review?.comment}</p>

      {reply ? (
        <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <CornerDownRight className="h-3.5 w-3.5" />
            Hotel Management Reply
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{reply}</p>
        </div>
      ) : null}
    </article>
  );
}
