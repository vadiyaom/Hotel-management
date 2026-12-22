import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import roomsApi from '../api/roomsApi.js';
import bookingsApi from '../api/bookingsApi.js';
import reviewsApi from '../api/reviewsApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import StarRating from '../components/StarRating.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import BookingSummaryCard from '../components/BookingSummaryCard.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { calculateNights, formatINR, getTodayISO } from '../utils/pricing.js';
import { getImageUrl } from '../utils/media.js';

const GALLERY_FALLBACKS = [
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
];

export default function RoomDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [room, setRoom] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [checkIn, setCheckIn] = useState(searchParams.get('check_in') || getTodayISO(1));
  const [checkOut, setCheckOut] = useState(searchParams.get('check_out') || getTodayISO(3));
  const [numGuests, setNumGuests] = useState(Number(searchParams.get('guests') || 2));
  const [specialRequests, setSpecialRequests] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const loadRoomData = useCallback(async () => {
    setLoading(true);
    try {
      const [roomData, reviewData] = await Promise.allSettled([
        roomsApi.getRoomById(id),
        reviewsApi.getRoomReviews(id),
      ]);
      if (roomData.status === 'fulfilled') {
        setRoom(roomData.value);
      } else {
        toast.error(getErrorMessage(roomData.reason, 'Room not found.'));
      }
      if (reviewData.status === 'fulfilled') {
        const list = Array.isArray(reviewData.value)
          ? reviewData.value
          : reviewData.value?.items || reviewData.value?.reviews || [];
        setReviews(list);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  if (loading) {
    return <LoadingSpinner fullScreen label="Loading room details..." />;
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="card p-8">
          <h2 className="text-lg font-semibold text-slate-900">Room Unavailable</h2>
          <p className="mt-2 text-sm text-slate-600">
            We could not find details for the requested room.
          </p>
          <Link to="/rooms" className="btn-primary mt-5 inline-flex">
            Back to Rooms
          </Link>
        </div>
      </div>
    );
  }

  const roomType = room.room_type || {};
  const typeName = roomType.name || room.room_type_name || 'Suite';
  const title = room.title || `${typeName}${room.room_number ? ` · Room ${room.room_number}` : ''}`;
  const pricePerNight = room.price_per_night ?? roomType.base_price_per_night ?? 0;
  const maxOccupancy = room.max_occupancy ?? roomType.max_occupancy ?? 2;
  const amenities = Array.isArray(room.amenities)
    ? room.amenities
    : Array.isArray(roomType.amenities)
      ? roomType.amenities
      : ['Free Wi-Fi', 'Air Conditioning', 'Smart TV', 'In-Room Safe', 'Room Service'];
  const rawGallery =
    Array.isArray(room.images) && room.images.length > 0
      ? room.images.map((u) => getImageUrl(u, GALLERY_FALLBACKS[0]))
      : [getImageUrl(room.image_url || roomType.image_url, GALLERY_FALLBACKS[0])];
  const gallery =
    rawGallery.length >= 3
      ? rawGallery
      : [...rawGallery, ...GALLERY_FALLBACKS].slice(0, 3);

  const nights = calculateNights(checkIn, checkOut);
  const avgRating =
    Number(room.average_rating ?? room.avg_rating ?? 0) ||
    (reviews.length > 0
      ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
      : 0);

  const handleBookNow = async (e) => {
    e.preventDefault();
    if (nights < 1) {
      toast.error('Check-out date must be at least 1 night after check-in.');
      return;
    }
    if (numGuests > maxOccupancy) {
      toast.error(`This room accommodates a maximum of ${maxOccupancy} guests.`);
      return;
    }
    if (!isAuthenticated) {
      toast('Please sign in to complete your booking.', { icon: '🔐' });
      navigate('/login', { state: { from: { pathname: `/rooms/${id}` } } });
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookingsApi.createBooking({
        room_id: Number(room.id),
        check_in: checkIn,
        check_out: checkOut,
        num_guests: Number(numGuests),
        special_requests: specialRequests.trim() || undefined,
      });
      toast.success('Reservation held! Proceed to payment.');
      const nextUrl = appliedCoupon?.code
        ? `/guest/checkout/${booking.id}?coupon=${encodeURIComponent(appliedCoupon.code)}`
        : `/guest/checkout/${booking.id}`;
      navigate(nextUrl);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create booking. Dates may overlap.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/rooms"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Rooms Catalog
      </Link>

      {/* Gallery */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="overflow-hidden rounded-2xl bg-slate-200 md:col-span-2 md:h-[400px]">
          <img
            src={gallery[0]}
            alt={title}
            onError={(e) => {
              e.currentTarget.src = GALLERY_FALLBACKS[0];
            }}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="hidden gap-3 md:grid md:h-[400px] md:grid-rows-2">
          {gallery.slice(1, 3).map((src, idx) => (
            <div key={src + idx} className="overflow-hidden rounded-2xl bg-slate-200">
              <img
                src={src}
                alt={`${title} view ${idx + 2}`}
                onError={(e) => {
                  e.currentTarget.src = GALLERY_FALLBACKS[1];
                }}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Main Content + Sticky Booking Form */}
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* Header Info */}
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {typeName}
                  </span>
                  {room.status ? <StatusBadge status={room.status} /> : null}
                </div>
                <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    Max {maxOccupancy} Guests
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    Floor {room.floor ?? 1}
                  </span>
                  <StarRating
                    value={avgRating}
                    readOnly
                    showValue
                    count={reviews.length || room.review_count || 0}
                  />
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-slate-900">{formatINR(pricePerNight)}</p>
                <p className="text-xs text-slate-500">per night + 12% GST</p>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-600">
              {room.description ||
                roomType.description ||
                'Thoughtfully appointed accommodations featuring plush bedding, contemporary furnishings, high-speed fiber Wi-Fi, ambient lighting, and round-the-clock room service.'}
            </p>

            {/* Availability notice */}
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
              <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                <strong>Real-time overlap protection:</strong> Dates are validated transactionally
                against existing reservations when you proceed to checkout. Same-day turnovers are
                supported.
              </p>
            </div>

            {/* Amenities */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">Included Amenities</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {amenities.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    {amenity}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Guest Reviews */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-indigo-600" />
                <h2 className="text-xl font-bold text-slate-900">Guest Reviews</h2>
              </div>
              <StarRating value={avgRating} readOnly showValue count={reviews.length} />
            </div>

            {reviews.length === 0 ? (
              <div className="card p-8 text-center">
                <p className="text-sm font-medium text-slate-700">No reviews yet for this room</p>
                <p className="mt-1 text-xs text-slate-500">
                  Be the first verified guest to share feedback after completing your stay!
                </p>
              </div>
            ) : (
              <div className="grid gap-4">
                {reviews.map((rev) => (
                  <ReviewCard key={rev.id} review={rev} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Booking Panel */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-4">
            <form onSubmit={handleBookNow} className="card p-5">
              <h2 className="text-base font-bold text-slate-900">Reserve This Room</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Choose your dates to calculate live GST & promo savings.
              </p>

              <div className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-text">Check-In</label>
                    <input
                      type="date"
                      value={checkIn}
                      min={getTodayISO(0)}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="input-field py-2"
                      required
                    />
                  </div>
                  <div>
                    <label className="label-text">Check-Out</label>
                    <input
                      type="date"
                      value={checkOut}
                      min={checkIn || getTodayISO(1)}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="input-field py-2"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="label-text">Number of Guests</label>
                  <select
                    value={numGuests}
                    onChange={(e) => setNumGuests(Number(e.target.value))}
                    className="input-field py-2"
                  >
                    {Array.from({ length: maxOccupancy }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-text">Special Requests (Optional)</label>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Early check-in, high floor, crib, dietary notes..."
                    className="input-field py-2"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || nights < 1}
                  className="btn-primary w-full py-2.5"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {submitting ? 'Reserving Room...' : 'Continue to Checkout'}
                </button>
              </div>
            </form>

            <BookingSummaryCard
              roomTitle={title}
              roomTypeName={typeName}
              checkIn={checkIn}
              checkOut={checkOut}
              nights={nights}
              pricePerNight={pricePerNight}
              numGuests={numGuests}
              appliedCoupon={appliedCoupon}
              onCouponChange={setAppliedCoupon}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
