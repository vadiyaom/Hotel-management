import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import toast from 'react-hot-toast';
import bookingsApi from '../api/bookingsApi.js';
import roomsApi from '../api/roomsApi.js';
import couponsApi from '../api/couponsApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import BookingSummaryCard from '../components/BookingSummaryCard.jsx';
import PaymentCheckoutButton from '../components/PaymentCheckoutButton.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { calculateNights, formatDate } from '../utils/pricing.js';

export default function BookingCheckoutPage() {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [room, setRoom] = useState(null);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const b = await bookingsApi.getBookingById(bookingId);
        if (!active) return;
        setBooking(b);

        let roomObj = b.room || null;
        if (!roomObj && b.room_id) {
          try {
            roomObj = await roomsApi.getRoomById(b.room_id);
          } catch {
            roomObj = null;
          }
        }
        if (active) setRoom(roomObj);

        const initialCode = searchParams.get('coupon');
        if (initialCode) {
          const nights = calculateNights(b.check_in, b.check_out);
          const rate =
            b.price_per_night_snapshot ??
            b.price_per_night ??
            roomObj?.price_per_night ??
            0;
          const subtotal = Number(b.subtotal ?? nights * Number(rate));
          if (subtotal > 0) {
            try {
              const res = await couponsApi.validateCoupon({
                code: initialCode,
                subtotal,
                nights,
              });
              if (res?.valid !== false && active) {
                const couponObj = res.coupon || res;
                setAppliedCoupon({
                  ...couponObj,
                  code: couponObj.code || initialCode.toUpperCase(),
                  discount_amount: res.discount_amount ?? couponObj.discount_amount,
                });
              }
            } catch {
              // ignore stale query param coupon
            }
          }
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Unable to load booking checkout details.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [bookingId, searchParams]);

  if (loading) {
    return <LoadingSpinner fullScreen label="Preparing checkout..." />;
  }

  if (!booking) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Booking Not Found</h2>
        <p className="mt-1 text-sm text-slate-500">
          This booking may have been cancelled or does not exist.
        </p>
        <Link to="/guest/bookings" className="btn-primary mt-5 inline-flex">
          Back to My Bookings
        </Link>
      </div>
    );
  }

  const nights = calculateNights(booking.check_in, booking.check_out) || booking.nights || 1;
  const pricePerNight =
    booking.price_per_night_snapshot ??
    booking.price_per_night ??
    room?.price_per_night ??
    room?.room_type?.base_price_per_night ??
    0;
  const roomTypeName = room?.room_type?.name || booking.room_type_name || 'Suite';
  const roomTitle =
    booking.room_title ||
    `${roomTypeName}${room?.room_number ? ` · Room ${room.room_number}` : ''}`;
  const isPending = String(booking.status || '').toUpperCase() === 'PENDING';

  return (
    <div className="space-y-6">
      <Link
        to="/guest/bookings"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Bookings
      </Link>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left Column: Guest & Stay Details */}
        <div className="space-y-5 lg:col-span-3">
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-500">
                  {booking.booking_reference || `Booking #${booking.id}`}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Confirm Stay & Payment
                </h2>
              </div>
              <StatusBadge status={booking.status} />
            </div>

            <div className="mt-5 flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <BedDouble className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{roomTitle}</h3>
                <p className="mt-0.5 text-sm text-slate-600">
                  {formatDate(booking.check_in)} → {formatDate(booking.check_out)} ({nights}{' '}
                  {nights === 1 ? 'night' : 'nights'}, {booking.num_guests ?? 1}{' '}
                  {(booking.num_guests ?? 1) === 1 ? 'guest' : 'guests'})
                </p>
                {booking.special_requests ? (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <strong>Special Request:</strong> {booking.special_requests}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-sm font-bold text-slate-900">Guest Details</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-3 text-sm">
                <User className="h-4 w-4 text-slate-400" />
                <span className="text-slate-700">{user?.full_name || booking.guest_name || '—'}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Mail className="h-4 w-4 text-slate-400" />
                <span className="text-slate-700">{user?.email || booking.guest_email || '—'}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Phone className="h-4 w-4 text-slate-400" />
                <span className="text-slate-700">{user?.phone || booking.guest_phone || 'Not provided'}</span>
              </div>
              {user?.gstin ? (
                <div className="flex items-center gap-3 text-sm">
                  <ShieldCheck className="h-4 w-4 text-indigo-500" />
                  <span className="font-mono text-xs text-slate-700">GSTIN: {user.gstin}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-600">
            <h4 className="mb-1.5 font-semibold text-slate-900">Payment & Cancellation Policy</h4>
            <p>
              Upon successful payment verification, your booking transitions instantly to{' '}
              <strong>CONFIRMED</strong> and a sequential GST invoice PDF is generated. Pending
              reservations can be cancelled freely before payment.
            </p>
          </div>
        </div>

        {/* Right Column: Summary + Payment Button */}
        <div className="lg:col-span-2">
          <BookingSummaryCard
            roomTitle={roomTitle}
            roomTypeName={roomTypeName}
            checkIn={booking.check_in}
            checkOut={booking.check_out}
            nights={nights}
            pricePerNight={pricePerNight}
            numGuests={booking.num_guests ?? 1}
            extraCharges={booking.extra_charges ?? 0}
            appliedCoupon={appliedCoupon}
            onCouponChange={isPending ? setAppliedCoupon : null}
            showCouponInput={isPending}
          >
            {isPending ? (
              <PaymentCheckoutButton
                bookingId={booking.id}
                bookingRef={booking.booking_reference || booking.booking_ref || `BK-${booking.id}`}
                hotelName="Grand Horizon Hotel"
                couponCode={appliedCoupon?.code || ''}
                guestInfo={user}
              />
            ) : (
              <div className="rounded-lg bg-emerald-50 p-3 text-center text-xs font-semibold text-emerald-700">
                This booking is already {booking.status}. No payment required.
              </div>
            )}
          </BookingSummaryCard>
        </div>
      </div>
    </div>
  );
}
