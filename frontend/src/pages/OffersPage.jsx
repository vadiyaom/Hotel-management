import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Check, Copy, Sparkles, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import couponsApi from '../api/couponsApi.js';
import { getErrorMessage } from '../api/client.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import { formatDate, formatINRCompact } from '../utils/pricing.js';

export default function OffersPage() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    couponsApi
      .getActiveOffers()
      .then((res) => setOffers(Array.isArray(res) ? res : res?.items || []))
      .catch((err) => toast.error(getErrorMessage(err, 'Unable to load current offers.')))
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Copied promo code ${code}!`);
      setTimeout(() => setCopiedCode(''), 2500);
    } catch {
      toast.success(`Use code ${code} at checkout!`);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-800 px-6 py-12 text-white shadow-lg sm:px-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5" />
          Direct Booking Offers
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          Exclusive Promo Codes & Seasonal Savings
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-indigo-100">
          Copy any active coupon code below and apply it inside your booking summary at checkout.
          GST is calculated transparently on the discounted taxable amount.
        </p>
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching active offers..." />
      ) : offers.length === 0 ? (
        <div className="card mt-10 px-6 py-16 text-center">
          <Tag className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No active promo codes right now
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Check back soon for holiday packages, weekend escapes, and corporate stay discounts.
          </p>
          <Link to="/rooms" className="btn-primary mt-5 inline-flex">
            Browse Available Rooms
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => {
            const isPercent = String(offer.discount_type || '').toUpperCase().includes('PERCENT');
            const headline = isPercent
              ? `${offer.discount_value}% OFF`
              : `${formatINRCompact(offer.discount_value)} OFF`;
            const isCopied = copiedCode === offer.code;

            return (
              <div
                key={offer.id || offer.code}
                className="card flex flex-col justify-between overflow-hidden"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center rounded-lg bg-emerald-50 px-3 py-1.5 text-lg font-extrabold text-emerald-700 ring-1 ring-emerald-600/20">
                      {headline}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      Active
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    {offer.title || offer.description || 'Direct Stay Discount'}
                  </h3>
                  {offer.title && offer.description ? (
                    <p className="mt-1 text-sm text-slate-600">{offer.description}</p>
                  ) : null}

                  <ul className="mt-4 space-y-1.5 text-xs text-slate-500">
                    {offer.min_booking_amount ? (
                      <li>• Min. booking subtotal: {formatINRCompact(offer.min_booking_amount)}</li>
                    ) : null}
                    {offer.min_nights ? (
                      <li>• Minimum stay: {offer.min_nights} nights</li>
                    ) : null}
                    {isPercent && offer.max_discount ? (
                      <li>• Maximum discount cap: {formatINRCompact(offer.max_discount)}</li>
                    ) : null}
                    <li className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Valid until {formatDate(offer.valid_until || offer.expires_at)}
                    </li>
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-200 bg-slate-50 px-6 py-4">
                  <span className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs font-bold tracking-widest text-slate-800">
                    {offer.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(offer.code)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      isCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {isCopied ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-12 text-center">
        <Link to="/rooms" className="btn-primary px-6 py-3">
          Pick a Room & Redeem Offer
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
