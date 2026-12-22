import { useState } from 'react';
import { Star } from 'lucide-react';

export default function StarRating({
  value = 0,
  onChange = null,
  readOnly = false,
  size = 'md',
  showValue = false,
  count = null,
}) {
  const [hovered, setHovered] = useState(0);
  const interactive = !readOnly && typeof onChange === 'function';
  const numericValue = Number(value || 0);
  const displayValue = hovered || numericValue;

  const sizeClass =
    size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-6 w-6' : 'h-4 w-4';

  return (
    <div className="inline-flex items-center gap-1">
      <div
        className="inline-flex items-center gap-0.5"
        onMouseLeave={() => interactive && setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = displayValue >= star - 0.25;
          if (!interactive) {
            return (
              <Star
                key={star}
                className={`${sizeClass} ${
                  filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                }`}
              />
            );
          }
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              onMouseEnter={() => setHovered(star)}
              className="rounded p-0.5 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-400"
              aria-label={`Rate ${star} out of 5 stars`}
            >
              <Star
                className={`${sizeClass} ${
                  filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                }`}
              />
            </button>
          );
        })}
      </div>
      {showValue ? (
        <span className="ml-1 text-xs font-semibold text-slate-700">
          {numericValue > 0 ? numericValue.toFixed(1) : 'New'}
          {count !== null && count !== undefined ? (
            <span className="font-normal text-slate-500"> ({count})</span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
