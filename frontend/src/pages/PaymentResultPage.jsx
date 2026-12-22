import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Tag,
  XCircle,
} from 'lucide-react';
import InvoiceDownloadButton from '../components/InvoiceDownloadButton.jsx';
import { formatINR } from '../utils/pricing.js';

export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const status = String(searchParams.get('status') || 'failed').toLowerCase();
  const isSuccess = status === 'success' || status === 'paid';
  const bookingId = searchParams.get('booking_id');
  const invoiceId = searchParams.get('invoice_id');
  const invoiceNumber = searchParams.get('invoice_number');
  const txId = searchParams.get('tx_id') || searchParams.get('payment_id');
  const paymentMethod = searchParams.get('method');
  const methodDetail = searchParams.get('method_detail');
  const discount = Number(searchParams.get('discount') || 0);
  const coupon = searchParams.get('coupon');
  const reason = searchParams.get('reason') || 'The payment could not be verified.';

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="card overflow-hidden p-8 text-center">
        {isSuccess ? (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
              <CheckCircle2 className="h-9 w-9" />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-slate-900">
              Payment Verified & Booking Confirmed!
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Your stay at Aurelia Grand Hotel is secured. Download your official GST tax invoice
              below.
            </p>

            <div className="mt-6 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
              {bookingId ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Booking Reference</span>
                  <span className="font-mono font-semibold text-slate-900">#BK-{bookingId}</span>
                </div>
              ) : null}
              {txId ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction ID</span>
                  <span className="font-mono text-xs font-semibold text-slate-900">{txId}</span>
                </div>
              ) : null}
              {methodDetail || paymentMethod ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-semibold text-slate-900">
                    {methodDetail || paymentMethod}
                  </span>
                </div>
              ) : null}
              {invoiceNumber ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice Number</span>
                  <span className="font-mono font-semibold text-slate-900">{invoiceNumber}</span>
                </div>
              ) : null}
              {discount > 0 ? (
                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-emerald-700">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Tag className="h-3.5 w-3.5" />
                    Coupon Savings {coupon ? `(${coupon})` : ''}
                  </span>
                  <span className="font-bold">−{formatINR(discount)}</span>
                </div>
              ) : null}
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {invoiceId ? (
                <InvoiceDownloadButton
                  invoiceId={invoiceId}
                  invoiceNumber={invoiceNumber}
                  variant="primary"
                  size="md"
                  label="Download PDF Invoice"
                />
              ) : null}
              <Link to="/guest/bookings" className="btn-secondary">
                View My Bookings
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        ) : (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/50">
              <XCircle className="h-9 w-9" />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-slate-900">Payment Unsuccessful</h2>
            <p className="mt-2 text-sm text-slate-600">{reason}</p>
            <p className="mt-1 text-xs text-slate-400">
              No charges were finalized. You can retry payment while your reservation remains pending.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {bookingId ? (
                <Link to={`/guest/checkout/${bookingId}`} className="btn-primary">
                  <RotateCcw className="h-4 w-4" />
                  Retry Payment
                </Link>
              ) : null}
              <Link to="/guest/bookings" className="btn-secondary">
                Back to My Bookings
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
