import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Car,
  Coffee,
  Dumbbell,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  UtensilsCrossed,
  Waves,
  Wifi,
} from 'lucide-react';
import roomsApi from '../api/roomsApi.js';
import couponsApi from '../api/couponsApi.js';
import reviewsApi from '../api/reviewsApi.js';
import RoomCard from '../components/RoomCard.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatINRCompact, getTodayISO } from '../utils/pricing.js';

const AMENITIES = [
  { icon: Wifi, title: 'High-Speed Wi-Fi', desc: 'Complimentary fiber connectivity in every suite.' },
  { icon: Waves, title: 'Rooftop Infinity Pool', desc: 'Temperature-controlled views overlooking the skyline.' },
  { icon: UtensilsCrossed, title: 'Fine Dining & Café', desc: '24/7 in-room dining and seasonal chef tasting menus.' },
  { icon: Coffee, title: 'Artisanal Breakfast', desc: 'Freshly brewed coffee and continental buffet daily.' },
  { icon: Dumbbell, title: 'Fitness & Spa', desc: 'Modern gym studio and restorative wellness therapies.' },
  { icon: Car, title: 'Valet & Airport Pickup', desc: 'Seamless arrivals with dedicated chauffeur service.' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [checkIn, setCheckIn] = useState(getTodayISO(1));
  const [checkOut, setCheckOut] = useState(getTodayISO(3));
  const [guests, setGuests] = useState(2);

  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [offers, setOffers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [roomsRes, typesRes, offersRes, reviewsRes] = await Promise.allSettled([
          roomsApi.getRooms({ limit: 6 }),
          roomsApi.getRoomTypes(),
          couponsApi.getActiveOffers(),
          reviewsApi.getHighlights(),
        ]);
        if (!active) return;
        if (roomsRes.status === 'fulfilled') {
          const list = Array.isArray(roomsRes.value) ? roomsRes.value : roomsRes.value?.items || [];
          setRooms(list.slice(0, 3));
        }
        if (typesRes.status === 'fulfilled') {
          const list = Array.isArray(typesRes.value) ? typesRes.value : typesRes.value?.items || [];
          setRoomTypes(list.slice(0, 4));
        }
        if (offersRes.status === 'fulfilled') {
          const list = Array.isArray(offersRes.value)
            ? offersRes.value
            : offersRes.value?.items || [];
          setOffers(list);
        }
        if (reviewsRes.status === 'fulfilled') {
          const list = Array.isArray(reviewsRes.value)
            ? reviewsRes.value
            : reviewsRes.value?.items || [];
          setReviews(list.slice(0, 3));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (checkIn) params.set('check_in', checkIn);
    if (checkOut) params.set('check_out', checkOut);
    if (guests) params.set('guests', String(guests));
    navigate(`/rooms?${params.toString()}`);
  };

  const featuredOffer = offers[0];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-900">
        <img
          src="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1800&q=80"
          alt="Aurelia Grand Hotel"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/55 to-slate-900/40" />

        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 sm:px-6 sm:pt-28 lg:px-8 lg:pb-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
              <Sparkles className="h-3.5 w-3.5" />
              Direct Booking Benefits · Instant GST Invoice
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Refined stays designed around effortless comfort.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              Reserve curated suites with live availability, promo savings, secure online payments,
              and downloadable PDF invoices right after confirmation.
            </p>
          </div>

          {/* Quick Search Bar */}
          <form
            onSubmit={handleQuickSearch}
            className="mt-10 grid gap-3 rounded-2xl border border-white/15 bg-white p-4 shadow-2xl sm:grid-cols-2 lg:grid-cols-4 lg:p-5"
          >
            <div>
              <label className="label-text flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                Check-In
              </label>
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
              <label className="label-text flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                Check-Out
              </label>
              <input
                type="date"
                value={checkOut}
                min={checkIn || getTodayISO(1)}
                onChange={(e) => setCheckOut(e.target.value)}
                className="input-field py-2"
                required
              />
            </div>

            <div>
              <label className="label-text flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                Guests
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="input-field py-2"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button type="submit" className="btn-primary h-[42px] w-full">
                <Search className="h-4 w-4" />
                Search Available Rooms
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Active Promo Banner */}
      {featuredOffer ? (
        <section className="border-b border-indigo-100 bg-indigo-600 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Tag className="h-4 w-4" />
              </span>
              <p>
                <strong className="font-bold">Special Offer:</strong> Use code{' '}
                <span className="rounded bg-white/20 px-2 py-0.5 font-mono text-xs font-bold tracking-wider">
                  {featuredOffer.code}
                </span>{' '}
                to save{' '}
                {String(featuredOffer.discount_type || '').toUpperCase().includes('PERCENT')
                  ? `${featuredOffer.discount_value}%`
                  : formatINRCompact(featuredOffer.discount_value)}{' '}
                on your next stay!
              </p>
            </div>
            <Link
              to="/offers"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              View All Offers
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      ) : (
        <section className="border-b border-indigo-100 bg-indigo-600 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 text-sm">
              <Tag className="h-4 w-4" />
              <span>Unlock exclusive seasonal promo codes and instant GST billing on direct bookings.</span>
            </div>
            <Link
              to="/offers"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              Explore Offers
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Featured Room Types / Rooms */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
              Accommodations
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Featured Rooms & Suites
            </h2>
          </div>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View All Rooms
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {roomTypes.length > 0 ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {roomTypes.map((rt) => (
              <Link
                key={rt.id}
                to={`/rooms?room_type_id=${rt.id}`}
                className="card flex items-center justify-between p-4 transition hover:border-indigo-300 hover:shadow-sm"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{rt.name}</h3>
                  <p className="text-xs text-slate-500">Up to {rt.max_occupancy} guests</p>
                </div>
                <span className="text-right text-xs font-bold text-indigo-600">
                  From {formatINRCompact(rt.base_price_per_night)}
                </span>
              </Link>
            ))}
          </div>
        ) : null}

        {loading ? (
          <LoadingSpinner label="Loading featured rooms..." />
        ) : rooms.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        ) : (
          <div className="card mt-8 p-10 text-center">
            <p className="text-sm text-slate-600">
              Room inventory will appear here once the backend API is connected.
            </p>
            <Link to="/rooms" className="btn-primary mt-4 inline-flex">
              Browse Rooms Catalog
            </Link>
          </div>
        )}
      </section>

      {/* Amenities */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
              Amenities
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything you expect from a flagship stay
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AMENITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-indigo-200 hover:bg-white"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest Review Highlights */}
      <section id="reviews" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
              Verified Stays
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Loved by our guests
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Checked-Out Guest Reviews
          </span>
        </div>

        {reviews.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {reviews.map((rev) => (
              <ReviewCard key={rev.id} review={rev} />
            ))}
          </div>
        ) : (
          <div className="card mt-8 p-8 text-center text-sm text-slate-500">
            Verified guest reviews will appear here as guests complete their stays.
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl bg-slate-900 px-6 py-12 text-center shadow-lg sm:px-12">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Plan your stay with instant confirmation & GST invoicing
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            Browse available rooms, apply promotional coupons at checkout, and download your official
            PDF invoice anytime from the Guest Portal.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/rooms" className="btn-primary px-6 py-3">
              Book a Room
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center rounded-lg border border-slate-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Contact Concierge
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
