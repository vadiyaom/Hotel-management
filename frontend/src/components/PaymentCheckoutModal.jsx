import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import paymentsApi from '../api/paymentsApi.js';
import { getErrorMessage } from '../api/client.js';
import InvoiceDownloadButton from './InvoiceDownloadButton.jsx';
import { formatINR } from '../utils/pricing.js';

const TABS = [
  { id: 'UPI', label: 'UPI / QR Code', icon: QrCode, desc: 'GPay, PhonePe, Paytm' },
  { id: 'CARD', label: 'Card', icon: CreditCard, desc: 'Credit / Debit' },
  { id: 'NETBANKING', label: 'NetBanking', icon: Landmark, desc: 'All Indian banks' },
  { id: 'WALLET', label: 'Wallets', icon: Wallet, desc: 'Paytm, Amazon Pay' },
  { id: 'HOTEL', label: 'Pay at Hotel', icon: Building2, desc: 'Offline / Reception' },
];

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay', handle: '@okaxis', color: 'border-blue-200 bg-blue-50 text-blue-700' },
  { id: 'phonepe', name: 'PhonePe', handle: '@ybl', color: 'border-purple-200 bg-purple-50 text-purple-700' },
  { id: 'paytm', name: 'Paytm', handle: '@paytm', color: 'border-sky-200 bg-sky-50 text-sky-700' },
  { id: 'bhim', name: 'BHIM', handle: '@upi', color: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
];

const POPULAR_BANKS = [
  { code: 'HDFC', name: 'HDFC Bank' },
  { code: 'ICICI', name: 'ICICI Bank' },
  { code: 'SBI', name: 'State Bank of India' },
  { code: 'AXIS', name: 'Axis Bank' },
  { code: 'KOTAK', name: 'Kotak Mahindra' },
  { code: 'PNB', name: 'Punjab National Bank' },
];

const OTHER_BANKS = [
  'Bank of Baroda',
  'Canara Bank',
  'Federal Bank',
  'IDFC FIRST Bank',
  'IndusInd Bank',
  'Yes Bank',
];

const WALLETS = [
  { id: 'Paytm Wallet', name: 'Paytm', desc: 'Instant linked wallet balance' },
  { id: 'Amazon Pay', name: 'Amazon Pay', desc: 'Pay via Amazon balance' },
  { id: 'PhonePe Wallet', name: 'PhonePe Wallet', desc: 'One-tap PhonePe checkout' },
  { id: 'Mobikwik', name: 'Mobikwik', desc: 'Quick wallet & ZIP pay' },
];

function detectCardNetwork(digits) {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

function formatCardNumber(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function isFutureExpiry(mmYy) {
  const m = mmYy.match(/^(\d{2})\/(\d{2})$/);
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const expEnd = new Date(year, month, 0, 23, 59, 59);
  return expEnd >= now;
}

export default function PaymentCheckoutModal({
  open,
  onClose,
  order,
  bookingId,
  bookingRef,
  hotelName = 'Grand Horizon Hotel',
  couponCode = '',
  guestInfo = {},
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('UPI');
  const [stage, setStage] = useState('form'); // form | processing | success | failed | hotel_reserved
  const [simulateFail, setSimulateFail] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successData, setSuccessData] = useState(null);

  // UPI state
  const [upiId, setUpiId] = useState('');
  const [selectedUpiApp, setSelectedUpiApp] = useState('gpay');
  const [secondsLeft, setSecondsLeft] = useState(300);

  // Card state (ephemeral ONLY — never sent to backend or logged!)
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // NetBanking & Wallet state
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [selectedWallet, setSelectedWallet] = useState('Paytm Wallet');

  const clearCardFields = () => {
    setCardNumber('');
    setCardName('');
    setCardExpiry('');
    setCardCvv('');
  };

  useEffect(() => {
    if (!open) {
      clearCardFields();
      return;
    }
    setStage('form');
    setErrorMsg('');
    setSuccessData(null);
    setSecondsLeft(300);
    setActiveTab('UPI');
    setCardName(guestInfo?.full_name || '');
  }, [open, guestInfo?.full_name]);

  useEffect(() => {
    if (!open || stage !== 'form' || activeTab !== 'UPI' || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, stage, activeTab, secondsLeft]);

  const payableAmount = Number(
    order?.amount ?? (order?.amount_paise ? order.amount_paise / 100 : 0),
  );
  const displayRef = bookingRef || order?.booking_ref || `BK-${bookingId}`;
  const upiUri = useMemo(() => {
    const pn = encodeURIComponent(hotelName);
    const tr = encodeURIComponent(displayRef);
    return `upi://pay?pa=grandhorizon@okaxis&pn=${pn}&am=${payableAmount.toFixed(2)}&tr=${tr}&cu=INR`;
  }, [hotelName, displayRef, payableAmount]);

  if (!open || !order) return null;

  const cardDigits = cardNumber.replace(/\D/g, '');
  const cardNetwork = detectCardNetwork(cardDigits);
  const last4 = cardDigits.slice(-4).padStart(4, '•');
  const timerMins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const timerSecs = String(secondsLeft % 60).padStart(2, '0');

  const executePayment = async ({ paymentMethod, methodDetail }) => {
    // Wipe raw card credentials immediately before making any async request
    clearCardFields();
    setErrorMsg('');
    setStage('processing');

    await new Promise((resolve) => setTimeout(resolve, 1500));

    if (simulateFail) {
      try {
        await paymentsApi.mockSimulate({
          booking_id: bookingId,
          coupon_code: couponCode || undefined,
          success: false,
          payment_method: paymentMethod,
          method_detail: methodDetail,
        });
      } catch {
        // Expected 402 simulated failure
      }
      setErrorMsg('Payment was declined by the simulated bank gateway. No money was deducted.');
      setStage('failed');
      toast.error('Simulated payment failed.');
      return;
    }

    try {
      const orderId = order.razorpay_order_id || order.order_id;
      const verified = await paymentsApi.verifyPayment({
        booking_id: bookingId,
        razorpay_order_id: orderId,
        razorpay_payment_id: order.mock_payment_id || `mock_pay_${Date.now()}`,
        razorpay_signature: order.mock_signature || 'mock_signature',
        payment_method: paymentMethod,
        method_detail: methodDetail,
      });
      setSuccessData({
        ...verified,
        payment_method: verified.payment_method || paymentMethod,
        method_detail: verified.method_detail || methodDetail,
      });
      setStage('success');
      toast.success('Payment verified! Booking confirmed.');
    } catch (err) {
      const msg = getErrorMessage(err, 'Payment verification failed.');
      setErrorMsg(msg);
      setStage('failed');
      toast.error(msg);
    }
  };

  const handleUpiQrPay = () => {
    if (secondsLeft <= 0) {
      toast.error('QR code expired. Please regenerate.');
      return;
    }
    const appName = UPI_APPS.find((a) => a.id === selectedUpiApp)?.name || 'UPI App';
    executePayment({
      paymentMethod: 'UPI_QR',
      methodDetail: `UPI QR (${appName})`,
    });
  };

  const handleUpiIdPay = (e) => {
    e.preventDefault();
    const cleaned = upiId.trim().toLowerCase();
    if (!/^[a-z0-9._\-]{2,}@[a-z]{2,}$/i.test(cleaned)) {
      toast.error('Enter a valid UPI ID (e.g., name@okaxis or name@ybl).');
      return;
    }
    executePayment({
      paymentMethod: 'UPI_ID',
      methodDetail: `UPI: ${cleaned}`,
    });
  };

  const handleCardPay = (e) => {
    e.preventDefault();
    if (cardDigits.length < 15 || cardDigits.length > 16) {
      toast.error('Enter a valid 15 or 16-digit card number.');
      return;
    }
    if (cardName.trim().length < 2) {
      toast.error('Enter the cardholder name.');
      return;
    }
    if (!isFutureExpiry(cardExpiry)) {
      toast.error('Enter a valid future expiry date (MM/YY).');
      return;
    }
    if (!/^\d{3,4}$/.test(cardCvv)) {
      toast.error('Enter a valid 3 or 4-digit CVV.');
      return;
    }
    // PCI-safe: strictly send masked network + last 4 digits ONLY!
    const maskedLast4 = cardDigits.slice(-4);
    const network = detectCardNetwork(cardDigits);
    executePayment({
      paymentMethod: 'CARD',
      methodDetail: `${network} •••• ${maskedLast4}`,
    });
  };

  const handleNetBankingPay = () => {
    if (!selectedBank) {
      toast.error('Select a bank to continue.');
      return;
    }
    executePayment({
      paymentMethod: 'NETBANKING',
      methodDetail: `${selectedBank} NetBanking`,
    });
  };

  const handleWalletPay = () => {
    executePayment({
      paymentMethod: 'WALLET',
      methodDetail: selectedWallet,
    });
  };

  const handlePayAtHotel = () => {
    clearCardFields();
    toast.success('Reservation kept PENDING. Pay at hotel reception on arrival.');
    setStage('hotel_reserved');
  };

  const handleGoToReceipt = () => {
    const params = new URLSearchParams({
      status: 'success',
      booking_id: String(bookingId),
    });
    if (successData?.invoice_id) params.set('invoice_id', String(successData.invoice_id));
    if (successData?.invoice_number) params.set('invoice_number', String(successData.invoice_number));
    if (successData?.provider_payment_id) params.set('tx_id', String(successData.provider_payment_id));
    if (successData?.payment_method) params.set('method', String(successData.payment_method));
    if (successData?.method_detail) params.set('method_detail', String(successData.method_detail));
    if (Number(successData?.discount_amount || order?.discount_amount || 0) > 0) {
      params.set('discount', String(successData?.discount_amount || order?.discount_amount));
    }
    if (couponCode) params.set('coupon', couponCode);
    onClose();
    navigate(`/guest/payment-result?${params.toString()}`, { replace: true });
  };

  const handleClose = () => {
    if (stage === 'processing') return;
    clearCardFields();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-4">
      <div
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Secure Payment Checkout"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-indigo-700 via-indigo-600 to-slate-900 px-5 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">{hotelName}</h2>
              <p className="mt-0.5 text-xs text-indigo-100">
                Booking Ref: <span className="font-mono font-semibold">{displayRef}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                <Lock className="h-3 w-3" />
                256-bit Secured
              </span>
              <p className="mt-0.5 text-xl font-extrabold tracking-tight">
                {formatINR(payableAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={stage === 'processing'}
              className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/15 hover:text-white disabled:opacity-40"
              aria-label="Close payment modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mock Mode Bar */}
        {stage === 'form' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900">
            <span className="font-medium">
              Test / Mock Checkout Mode active — zero real money will be charged.
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={simulateFail}
                onChange={(e) => setSimulateFail(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
              />
              Simulate Failed Payment
            </label>
          </div>
        ) : null}

        {/* Body */}
        {stage === 'form' ? (
          <div className="grid flex-1 overflow-y-auto md:grid-cols-12">
            {/* Left Tab Navigation */}
            <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 p-2 md:col-span-4 md:flex-col md:border-b-0 md:border-r md:p-3">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition md:w-full ${
                      active
                        ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-200'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-indigo-600 text-white' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="leading-tight">
                      <span className="block text-xs font-bold">{tab.label}</span>
                      <span className="hidden text-[10px] text-slate-400 md:block">{tab.desc}</span>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Right Payment Form Pane */}
            <div className="p-5 sm:p-6 md:col-span-8">
              {/* UPI / QR Code */}
              {activeTab === 'UPI' ? (
                <div className="space-y-5">
                  <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-start sm:gap-5">
                    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                      {secondsLeft > 0 ? (
                        <QRCodeSVG value={upiUri} size={136} level="M" />
                      ) : (
                        <div className="flex h-[136px] w-[136px] flex-col items-center justify-center gap-2 text-center text-xs text-slate-500">
                          <Clock className="h-6 w-6 text-amber-500" />
                          <span>QR Expired</span>
                          <button
                            type="button"
                            onClick={() => setSecondsLeft(300)}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Refresh
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex-1 text-center sm:mt-0 sm:text-left">
                      <h3 className="text-sm font-bold text-slate-900">Scan QR with any UPI App</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Open your preferred app, scan the QR, and confirm {formatINR(payableAmount)}.
                      </p>
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                        <Clock className="h-3.5 w-3.5" />
                        Expires in {timerMins}:{timerSecs}
                      </p>

                      <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                        {UPI_APPS.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => {
                              setSelectedUpiApp(app.id);
                              if (upiId && !upiId.includes('@')) {
                                setUpiId(`${upiId}${app.handle}`);
                              }
                            }}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              selectedUpiApp === app.id
                                ? app.color + ' ring-1 ring-indigo-300'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {app.name}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleUpiQrPay}
                        disabled={secondsLeft <= 0}
                        className="btn-primary mt-3.5 w-full py-2 text-xs sm:w-auto"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        Confirm QR Payment · {formatINR(payableAmount)}
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wide">
                      <span className="bg-white px-2 font-semibold text-slate-400">
                        Or Pay Using UPI ID
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleUpiIdPay} className="space-y-3">
                    <div>
                      <label className="label-text">Enter UPI ID</label>
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="aarav@okaxis or name@ybl"
                        className="input-field"
                      />
                    </div>
                    <button type="submit" className="btn-primary w-full py-2.5">
                      Verify & Pay {formatINR(payableAmount)}
                    </button>
                  </form>
                </div>
              ) : null}

              {/* Credit / Debit Card */}
              {activeTab === 'CARD' ? (
                <form onSubmit={handleCardPay} className="space-y-4">
                  {/* Live Visual Card Preview */}
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-indigo-700 p-5 text-white shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="h-7 w-10 rounded-md bg-amber-300/80 ring-1 ring-amber-200" />
                      <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold tracking-wider">
                        {cardNetwork}
                      </span>
                    </div>
                    <p className="mt-6 font-mono text-lg tracking-widest sm:text-xl">
                      {cardNumber || '•••• •••• •••• ••••'}
                    </p>
                    <div className="mt-5 flex items-end justify-between text-xs">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-indigo-200">
                          Cardholder
                        </p>
                        <p className="mt-0.5 font-semibold uppercase tracking-wide">
                          {cardName || 'YOUR NAME'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-indigo-200">
                          Valid Thru
                        </p>
                        <p className="mt-0.5 font-mono font-semibold">{cardExpiry || 'MM/YY'}</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="label-text">Card Number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      placeholder="4242 4242 4242 4242"
                      className="input-field font-mono tracking-wider"
                      required
                    />
                  </div>

                  <div>
                    <label className="label-text">Cardholder Name</label>
                    <input
                      type="text"
                      autoComplete="off"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">Expiry Date</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                        placeholder="MM/YY"
                        maxLength={5}
                        className="input-field font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="label-text">CVV</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="•••"
                        maxLength={4}
                        className="input-field font-mono"
                        required
                      />
                    </div>
                  </div>

                  {/* Explicit PCI Notice */}
                  <div className="flex items-start gap-2 rounded-lg border border-indigo-100 bg-indigo-50/70 p-2.5 text-[11px] text-indigo-800">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <p>
                      PCI-Safe: Raw card number, expiry, and CVV are <strong>never</strong> sent to
                      or stored on our server. Only masked metadata ({cardNetwork} •••• {last4}) is
                      recorded in mock mode; live mode uses Razorpay/Stripe hosted elements.
                    </p>
                  </div>

                  <button type="submit" className="btn-primary w-full py-2.5">
                    Pay {formatINR(payableAmount)}
                  </button>
                </form>
              ) : null}

              {/* NetBanking */}
              {activeTab === 'NETBANKING' ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Popular Indian Banks</h3>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {POPULAR_BANKS.map((bank) => {
                        const active = selectedBank === bank.name;
                        return (
                          <button
                            key={bank.code}
                            type="button"
                            onClick={() => setSelectedBank(bank.name)}
                            className={`rounded-xl border p-3 text-left transition ${
                              active
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Landmark className="h-4 w-4 text-indigo-600" />
                            <p className="mt-1.5 text-xs font-bold">{bank.code}</p>
                            <p className="truncate text-[10px] text-slate-500">{bank.name}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="label-text">Or Select Another Bank</label>
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="input-field"
                    >
                      {POPULAR_BANKS.map((b) => (
                        <option key={b.code} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                      {OTHER_BANKS.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button type="button" onClick={handleNetBankingPay} className="btn-primary w-full py-2.5">
                    Proceed with {selectedBank} · {formatINR(payableAmount)}
                  </button>
                </div>
              ) : null}

              {/* Wallets */}
              {activeTab === 'WALLET' ? (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">Select Digital Wallet</h3>
                  <div className="space-y-2.5">
                    {WALLETS.map((w) => {
                      const active = selectedWallet === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setSelectedWallet(w.id)}
                          className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-300'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-indigo-600">
                              <Wallet className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{w.name}</p>
                              <p className="text-xs text-slate-500">{w.desc}</p>
                            </div>
                          </div>
                          <span
                            className={`h-4 w-4 rounded-full border-2 ${
                              active ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" onClick={handleWalletPay} className="btn-primary w-full py-2.5">
                    Pay with {selectedWallet} · {formatINR(payableAmount)}
                  </button>
                </div>
              ) : null}

              {/* Pay at Hotel */}
              {activeTab === 'HOTEL' ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Pay at Hotel Reception (Offline)
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          Keep your booking reserved in <strong>PENDING</strong> status and pay via
                          Cash, Card POS, or Desk UPI during check-in. Reception staff will mark it
                          paid and issue your GST PDF invoice immediately.
                        </p>
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={handlePayAtHotel} className="btn-primary w-full py-2.5">
                    Confirm Reservation (Pay at Hotel)
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Processing Stage */}
        {stage === 'processing' ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
            <h3 className="mt-5 text-lg font-bold text-slate-900">Processing Payment...</h3>
            <p className="mt-1.5 max-w-sm text-sm text-slate-500">
              Verifying transaction signature securely with {hotelName} payment gateway. Do not
              close this window.
            </p>
          </div>
        ) : null}

        {/* Success Stage */}
        {stage === 'success' && successData ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
              <CheckCircle2 className="h-9 w-9" />
            </span>
            <h3 className="mt-5 text-2xl font-bold text-slate-900">Payment Successful!</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Your reservation is confirmed and your GST tax invoice is ready.
            </p>

            <div className="mt-6 w-full max-w-md space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono text-xs font-semibold text-slate-900">
                  {successData.provider_payment_id}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-semibold text-slate-900">
                  {successData.method_detail || successData.payment_method}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-bold text-emerald-700">
                  {formatINR(successData.total_amount || payableAmount)}
                </span>
              </div>
              {successData.invoice_number ? (
                <div className="flex justify-between gap-2 border-t border-slate-200 pt-2">
                  <span className="text-slate-500">Invoice #</span>
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {successData.invoice_number}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {successData.invoice_id ? (
                <InvoiceDownloadButton
                  invoiceId={successData.invoice_id}
                  invoiceNumber={successData.invoice_number}
                  variant="primary"
                  size="md"
                  label="Download PDF Invoice"
                />
              ) : null}
              <button type="button" onClick={handleGoToReceipt} className="btn-secondary">
                View Full Receipt
              </button>
            </div>
          </div>
        ) : null}

        {/* Failed Stage */}
        {stage === 'failed' ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-8 ring-rose-50/60">
              <XCircle className="h-9 w-9" />
            </span>
            <h3 className="mt-5 text-xl font-bold text-slate-900">Payment Failed</h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">{errorMsg}</p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setStage('form');
                  setSimulateFail(false);
                }}
                className="btn-primary"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Payment
              </button>
              <button type="button" onClick={handleClose} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        ) : null}

        {/* Pay at Hotel Confirmed Stage */}
        {stage === 'hotel_reserved' ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-8 ring-amber-50/60">
              <Building2 className="h-8 w-8" />
            </span>
            <h3 className="mt-5 text-xl font-bold text-slate-900">Reserved — Pay at Hotel</h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Booking <strong className="font-mono">{displayRef}</strong> remains{' '}
              <strong>PENDING</strong>. Please pay {formatINR(payableAmount)} at the hotel
              reception during check-in.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/guest/bookings');
              }}
              className="btn-primary mt-6"
            >
              Go to My Bookings
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
