import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Loader2, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import paymentsApi from '../api/paymentsApi.js';
import { getErrorMessage } from '../api/client.js';
import PaymentCheckoutModal from './PaymentCheckoutModal.jsx';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[data-razorpay="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpay = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PaymentCheckoutButton({
  bookingId,
  bookingRef = '',
  hotelName = 'Grand Horizon Hotel',
  couponCode = '',
  guestInfo = {},
  disabled = false,
  className = '',
  label = 'Pay Securely Now',
}) {
  const navigate = useNavigate();
  const [initiating, setInitiating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);

  const navigateSuccess = (result, fallbackOrder = {}) => {
    const params = new URLSearchParams({
      status: 'success',
      booking_id: String(bookingId),
    });
    const invoiceId = result?.invoice_id || result?.invoice?.id;
    const invoiceNumber = result?.invoice_number || result?.invoice?.invoice_number;
    const txId =
      result?.provider_payment_id ||
      result?.transaction_id ||
      result?.razorpay_payment_id ||
      fallbackOrder?.order_id ||
      '';
    const discount = result?.discount_amount ?? fallbackOrder?.discount_amount ?? 0;

    if (invoiceId) params.set('invoice_id', String(invoiceId));
    if (invoiceNumber) params.set('invoice_number', String(invoiceNumber));
    if (txId) params.set('tx_id', String(txId));
    if (result?.payment_method) params.set('method', String(result.payment_method));
    if (result?.method_detail) params.set('method_detail', String(result.method_detail));
    if (Number(discount) > 0) params.set('discount', String(discount));
    if (couponCode) params.set('coupon', couponCode);

    navigate(`/guest/payment-result?${params.toString()}`, { replace: true });
  };

  const navigateFailure = (reason = 'Payment could not be completed.') => {
    const params = new URLSearchParams({
      status: 'failed',
      booking_id: String(bookingId),
      reason,
    });
    navigate(`/guest/payment-result?${params.toString()}`, { replace: true });
  };

  const handleLiveRazorpay = async (order) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      toast.error('Failed to load Razorpay Checkout SDK. Check your connection.');
      return;
    }

    const rzp = new window.Razorpay({
      key: order.razorpay_key_id || order.key_id || order.key,
      amount: order.amount_paise || Math.round(Number(order.amount || 0) * 100),
      currency: order.currency || 'INR',
      name: hotelName,
      description: `Booking ${bookingRef || `#${bookingId}`}`,
      order_id: order.razorpay_order_id || order.order_id,
      prefill: {
        name: guestInfo?.full_name || '',
        email: guestInfo?.email || '',
        contact: guestInfo?.phone || '',
      },
      theme: { color: '#4F46E5' },
      handler: async (response) => {
        setVerifying(true);
        try {
          const verified = await paymentsApi.verifyPayment({
            booking_id: bookingId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            payment_method: 'ONLINE_RAZORPAY',
            method_detail: 'Razorpay Checkout',
          });
          toast.success('Payment verified! Booking confirmed.');
          navigateSuccess(verified, order);
        } catch (err) {
          const msg = getErrorMessage(err, 'Payment verification failed.');
          toast.error(msg);
          navigateFailure(msg);
        } finally {
          setVerifying(false);
        }
      },
      modal: {
        ondismiss: () => {
          toast('Payment window closed before completion.', { icon: 'ℹ️' });
        },
      },
    });

    rzp.on('payment.failed', (resp) => {
      const reason = resp?.error?.description || 'Transaction was declined by Razorpay.';
      toast.error(reason);
      navigateFailure(reason);
    });

    rzp.open();
  };

  const handlePayClick = async () => {
    setInitiating(true);
    try {
      const order = await paymentsApi.createOrder({
        booking_id: bookingId,
        coupon_code: couponCode || undefined,
      });

      const isMock =
        order?.mock_mode === true ||
        order?.mock === true ||
        String(order?.provider || '').toLowerCase() === 'mock';

      if (isMock) {
        setActiveOrder(order);
        return;
      }

      if (order?.checkout_url) {
        window.location.assign(order.checkout_url);
        return;
      }

      await handleLiveRazorpay(order);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not initiate payment order.'));
    } finally {
      setInitiating(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePayClick}
        disabled={disabled || initiating || verifying}
        className={`btn-primary w-full py-3 text-sm ${className}`}
      >
        {initiating || verifying ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CreditCard className="h-4 w-4" />
        )}
        {initiating
          ? 'Opening Secure Checkout...'
          : verifying
            ? 'Verifying Payment...'
            : label}
      </button>

      <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        UPI QR · Cards · NetBanking · Wallets · Pay at Hotel
      </div>

      <PaymentCheckoutModal
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrder(null)}
        order={activeOrder}
        bookingId={bookingId}
        bookingRef={bookingRef}
        hotelName={hotelName}
        couponCode={couponCode}
        guestInfo={guestInfo}
      />
    </>
  );
}
