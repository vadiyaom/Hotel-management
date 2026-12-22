import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';
import roomsApi from '../api/roomsApi.js';
import { getErrorMessage } from '../api/client.js';
import RoomCard from '../components/RoomCard.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { getTodayISO } from '../utils/pricing.js';

export default function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [roomTypes, setRoomTypes] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    check_in: searchParams.get('check_in') || '',
    check_out: searchParams.get('check_out') || '',
    room_type_id: searchParams.get('room_type_id') || '',
    guests: searchParams.get('guests') || '',
    max_price: searchParams.get('max_price') || '',
    min_rating: searchParams.get('min_rating') || '',
  });

  useEffect(() => {
    roomsApi
      .getRoomTypes()
      .then((res) => setRoomTypes(Array.isArray(res) ? res : res?.items || []))
      .catch(() => {});
  }, []);

  const fetchRooms = useCallback(async (activeFilters) => {
    setLoading(true);
    try {
      const data = await roomsApi.getRooms({
        check_in: activeFilters.check_in || undefined,
        check_out: activeFilters.check_out || undefined,
        room_type_id: activeFilters.room_type_id || undefined,
        guests: activeFilters.guests || undefined,
        max_price: activeFilters.max_price || undefined,
        min_rating: activeFilters.min_rating || undefined,
      });
      setRooms(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load rooms.'));
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms({
      check_in: searchParams.get('check_in') || '',
      check_out: searchParams.get('check_out') || '',
      room_type_id: searchParams.get('room_type_id') || '',
      guests: searchParams.get('guests') || '',
      max_price: searchParams.get('max_price') || '',
      min_rating: searchParams.get('min_rating') || '',
    });
  }, [searchParams, fetchRooms]);

  const handleApply = (e) => {
    e.preventDefault();
    if (filters.check_in && filters.check_out && filters.check_out <= filters.check_in) {
      toast.error('Check-out date must be after check-in date.');
      return;
    }
    const next = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) next.set(k, String(v));
    });
    setSearchParams(next);
  };

  const handleReset = () => {
    const empty = {
      check_in: '',
      check_out: '',
      room_type_id: '',
      guests: '',
      max_price: '',
      min_rating: '',
    };
    setFilters(empty);
    setSearchParams({});
  };

  const bookingQuery = new URLSearchParams();
  if (filters.check_in) bookingQuery.set('check_in', filters.check_in);
  if (filters.check_out) bookingQuery.set('check_out', filters.check_out);
  if (filters.guests) bookingQuery.set('guests', filters.guests);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Catalog
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          Explore Rooms & Suites
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Filter live availability by travel dates, category, guest capacity, price range, and rating.
        </p>
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleApply} className="card mb-8 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          Filter Rooms
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="label-text">Check-In</label>
            <input
              type="date"
              min={getTodayISO(0)}
              value={filters.check_in}
              onChange={(e) => setFilters((p) => ({ ...p, check_in: e.target.value }))}
              className="input-field py-2"
            />
          </div>

          <div>
            <label className="label-text">Check-Out</label>
            <input
              type="date"
              min={filters.check_in || getTodayISO(1)}
              value={filters.check_out}
              onChange={(e) => setFilters((p) => ({ ...p, check_out: e.target.value }))}
              className="input-field py-2"
            />
          </div>

          <div>
            <label className="label-text">Room Type</label>
            <select
              value={filters.room_type_id}
              onChange={(e) => setFilters((p) => ({ ...p, room_type_id: e.target.value }))}
              className="input-field py-2"
            >
              <option value="">All Types</option>
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Guests</label>
            <select
              value={filters.guests}
              onChange={(e) => setFilters((p) => ({ ...p, guests: e.target.value }))}
              className="input-field py-2"
            >
              <option value="">Any Capacity</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}+ Guests
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Max Price (₹)</label>
            <input
              type="number"
              min="500"
              step="500"
              placeholder="e.g. 12000"
              value={filters.max_price}
              onChange={(e) => setFilters((p) => ({ ...p, max_price: e.target.value }))}
              className="input-field py-2"
            />
          </div>

          <div>
            <label className="label-text">Min Rating</label>
            <select
              value={filters.min_rating}
              onChange={(e) => setFilters((p) => ({ ...p, min_rating: e.target.value }))}
              className="input-field py-2"
            >
              <option value="">Any Rating</option>
              <option value="4.5">4.5★ & up</option>
              <option value="4">4.0★ & up</option>
              <option value="3">3.0★ & up</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button type="button" onClick={handleReset} className="btn-secondary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
          <button type="submit" className="btn-primary py-2 text-xs">
            <Filter className="h-3.5 w-3.5" />
            Apply Filters
          </button>
        </div>
      </form>

      {/* Results */}
      {loading ? (
        <LoadingSpinner label="Checking room availability..." />
      ) : rooms.length === 0 ? (
        <div className="card px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-slate-900">No rooms match your filters</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try widening your price range, guest count, or travel dates.
          </p>
          <button type="button" onClick={handleReset} className="btn-primary mt-5">
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-600">
            Showing <strong className="text-slate-900">{rooms.length}</strong>{' '}
            {rooms.length === 1 ? 'room' : 'rooms'}
            {filters.check_in && filters.check_out ? ' available for selected dates' : ''}
          </p>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} queryString={bookingQuery.toString()} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
