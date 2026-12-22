import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  Coffee,
  Tv,
  Users,
  Waves,
  Wifi,
  Wind,
} from 'lucide-react';
import StarRating from './StarRating.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatINRCompact } from '../utils/pricing.js';
import { DEFAULT_ROOM_PLACEHOLDER, getImageUrl } from '../utils/media.js';

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=900&q=80',
];

function getAmenityIcon(label) {
  const lower = String(label || '').toLowerCase();
  if (lower.includes('wifi') || lower.includes('wi-fi')) return Wifi;
  if (lower.includes('ac') || lower.includes('air')) return Wind;
  if (lower.includes('breakfast') || lower.includes('coffee')) return Coffee;
  if (lower.includes('pool') || lower.includes('spa')) return Waves;
  if (lower.includes('tv')) return Tv;
  return BedDouble;
}

export default function RoomCard({ room, queryString = '' }) {
  const id = room?.id;
  const roomType = room?.room_type || {};
  const typeName = roomType.name || room?.room_type_name || 'Standard Room';
  const title = room?.title || `${typeName}${room?.room_number ? ` · ${room.room_number}` : ''}`;
  const price = room?.price_per_night ?? roomType.base_price_per_night ?? 0;
  const maxGuests = room?.max_occupancy ?? roomType.max_occupancy ?? 2;
  const avgRating = Number(room?.average_rating ?? room?.avg_rating ?? 0);
  const reviewCount = room?.review_count ?? 0;
  const amenities = Array.isArray(room?.amenities)
    ? room.amenities
    : Array.isArray(roomType?.amenities)
      ? roomType.amenities
      : ['Free Wi-Fi', 'AC', 'Smart TV'];

  const imageSrc = getImageUrl(
    room?.image_url || roomType?.image_url,
    FALLBACK_IMAGES[(Number(id) || 0) % FALLBACK_IMAGES.length] || DEFAULT_ROOM_PLACEHOLDER,
  );

  const targetUrl = `/rooms/${id}${queryString ? `?${queryString}` : ''}`;

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-52 w-full overflow-hidden bg-slate-200">
        <img
          src={imageSrc}
          alt={title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGES[0];
          }}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            {typeName}
          </span>
        </div>
        {room?.status ? (
          <div className="absolute right-3 top-3">
            <StatusBadge status={room.status} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600">
            {title}
          </h3>
          <StarRating value={avgRating} readOnly size="sm" showValue count={reviewCount} />
        </div>

        <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Up to {maxGuests} guests
          </span>
          {room?.floor !== undefined ? <span>Floor {room.floor}</span> : null}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {amenities.slice(0, 4).map((item) => {
            const Icon = getAmenityIcon(item);
            return (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
              >
                <Icon className="h-3 w-3 text-slate-500" />
                {item}
              </span>
            );
          })}
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-lg font-bold text-slate-900">
              {formatINRCompact(price)}
              <span className="text-xs font-normal text-slate-500"> / night</span>
            </p>
            <p className="text-[11px] text-slate-400">+ 12% GST at checkout</p>
          </div>
          <Link to={targetUrl} className="btn-primary px-3.5 py-2 text-xs">
            View Details / Book
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
