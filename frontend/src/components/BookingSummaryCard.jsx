import { useState } from 'react';
import { CheckCircle2, Loader2, Tag, X } from 'lucide-react';
import toast from 'react-hot-toast';
import couponsApi from '../api/couponsApi.js';
import { getErrorMessage } from '../api/client.js';
import { calculateStayPricing, formatDate, formatINR } from '../utils/pricing.js';

export default function BookingSummaryCard({
  roomTitle = 'Selected Room',
  roomTypeName = '',
  checkIn,
  checkOut,
  nights = 0,
  pricePerNight = 0,
  numGuests = 1,
  extraCharges = 0,
  appliedCoupon = null,
  onCouponChange = null,
  showCouponInput = true,
  children = null,
}) {
  const [codeInput, setCodeInput] = useState(appliedCoupon?.code || '');
  const [validating, setValidating] = useState(false);

  const pricing = calculateStayPricing({
    pricePerNight,
    nights,
    extraCharges,
    coupon: appliedCoupon,
  });

  const handleApplyCoupon = async (e) => {
    e?.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      toast.error('Please enter a promo code.');
      return;
    }
    if (pricing.subtotal <= 0) {
      toast.error('Select valid check-in and check-out dates first.');
      return;
    }
    setValidating(true);
    try {
      const result = await couponsApi.validateCoupon({
        code: cleaned,
        subtotal: pricing.subtotal,
        nights: pricing.nights,
      });
      if (result.valid === false) {
        toast.error(result.message || 'Promo code is not applicable.');
        return;
      }
      const couponObj = result.coupon || result;
      onCouponChange?.({
        ...couponObj,
        code: couponObj.code || cleaned,
        discount_amount: result.discount_amount ?? couponObj.discount_amount,
      });
      toast.success(`Promo code ${cleaned} applied!`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid or expired promo code.'));
    } finally {
      setValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCodeInput('');
    onCouponChange?.(null);
    toast.success('Promo code removed.');
  };

  return (
    <div className="card p-6">
      <div className="border-b border-slate-100 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
          Booking Summary
        </p>
        <h3 className="mt-1 text-base font-bold text-slate-900">{roomTitle}</h3>
        {roomTypeName ? <p className="text-xs text-slate-500">{roomTypeName}</p> : null}

        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
          <div>
            <span className="block font-medium text-slate-500">Check-In</span>
            <span className="font-semibold text-slate-800">{formatDate(checkIn)}</span>
          </div>
          <div>
            <span className="block font-medium text-slate-500">Check-Out</span>
            <span className="font-semibold text-slate-800">{formatDate(checkOut)}</span>
          </div>
          <div>
            <span className="block font-medium text-slate-500">Duration</span>
            <span className="font-semibold text-slate-800">
              {pricing.nights} {pricing.nights === 1 ? 'Night' : 'Nights'}
            </span>
          </div>
          <div>
            <span className="block font-medium text-slate-500">Guests</span>
            <span className="font-semibold text-slate-800">{numGuests}</span>
          </div>
        </div>
      </div>

      {showCouponInput && onCouponChange ? (
        <div className="border-b border-slate-100 py-4">
          <label className="label-text flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-indigo-600" />
            Promo Code / Coupon
          </label>
          {appliedCoupon ? (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <div>
                  <p className="text-xs font-bold text-emerald-800">{appliedCoupon.code}</p>
                  <p className="text-[11px] text-emerald-700">
                    You save {formatINR(pricing.discount)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="e.g. WELCOME15"
                className="input-field py-2 uppercase"
              />
              <button
                type="submit"
                disabled={validating}
                className="btn-secondary shrink-0 px-4 py-2 text-xs"
              >
                {validating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Apply'}
              </button>
            </form>
          )}
        </div>
      ) : null}

      <div className="space-y-2.5 py-4 text-sm">
        <div className="flex items-center justify-between text-slate-600">
          <span>
            Room ({formatINR(pricing.pricePerNight)} × {pricing.nights}{' '}
            {pricing.nights === 1 ? 'night' : 'nights'})
          </span>
          <span className="font-medium text-slate-900">{formatINR(pricing.subtotal)}</span>
        </div>

        {pricing.discount > 0 ? (
          <div className="flex items-center justify-between text-emerald-700">
            <span>
              Discount {appliedCoupon?.code ? `(${appliedCoupon.code})` : ''}
            </span>
            <span className="font-semibold">−{formatINR(pricing.discount)}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-slate-600">
          <span>Taxable Amount</span>
          <span className="font-medium text-slate-800">{formatINR(pricing.taxableAmount)}</span>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>CGST (6%)</span>
          <span>{formatINR(pricing.cgst)}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>SGST (6%)</span>
          <span>{formatINR(pricing.sgst)}</span>
        </div>

        {pricing.extraCharges > 0 ? (
          <div className="flex items-center justify-between text-slate-600">
            <span>Extra Room Service Charges</span>
            <span className="font-medium text-slate-900">{formatINR(pricing.extraCharges)}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="text-base font-bold text-slate-900">Grand Total</span>
          <span className="text-xl font-bold text-indigo-700">
            {formatINR(pricing.grandTotal)}
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Final payable amount is verified server-side during payment order creation.
        </p>
      </div>

      {children ? <div className="pt-2">{children}</div> : null}
    </div>
  );
}
