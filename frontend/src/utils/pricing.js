export const CGST_RATE = 0.06;
export const SGST_RATE = 0.06;
export const TOTAL_GST_RATE = CGST_RATE + SGST_RATE;

export function formatINR(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatINRCompact(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  const nights = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return nights > 0 ? nights : 0;
}

export function calculateCouponDiscount(subtotal, coupon) {
  if (!coupon || subtotal <= 0) return 0;
  if (coupon.discount_amount !== undefined && coupon.discount_amount !== null) {
    return Math.min(subtotal, Math.max(0, Number(coupon.discount_amount)));
  }
  const type = String(coupon.discount_type || '').toUpperCase();
  const value = Number(coupon.discount_value ?? coupon.value ?? 0);
  let discount = 0;
  if (type === 'PERCENT' || type === 'PERCENTAGE') {
    discount = (subtotal * value) / 100;
    if (coupon.max_discount && Number(coupon.max_discount) > 0) {
      discount = Math.min(discount, Number(coupon.max_discount));
    }
  } else {
    discount = value;
  }
  return Math.min(subtotal, Math.max(0, roundMoney(discount)));
}

export function calculateStayPricing({
  pricePerNight = 0,
  nights = 0,
  extraCharges = 0,
  coupon = null,
}) {
  const rate = Number(pricePerNight || 0);
  const safeNights = Math.max(0, Number(nights || 0));
  const extra = Math.max(0, Number(extraCharges || 0));

  const subtotal = roundMoney(rate * safeNights);
  const discount = calculateCouponDiscount(subtotal, coupon);
  const taxableAmount = roundMoney(Math.max(0, subtotal - discount));
  const cgst = roundMoney(taxableAmount * CGST_RATE);
  const sgst = roundMoney(taxableAmount * SGST_RATE);
  const totalTax = roundMoney(cgst + sgst);
  const grandTotal = roundMoney(taxableAmount + totalTax + extra);

  return {
    nights: safeNights,
    pricePerNight: rate,
    subtotal,
    discount,
    taxableAmount,
    cgst,
    sgst,
    totalTax,
    extraCharges: extra,
    grandTotal,
  };
}

export function roundMoney(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).includes('T') ? dateStr : `${dateStr}T00:00:00`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
