import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import supportApi from '../api/supportApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORIES = [
  'Booking & Reservation',
  'Payment & Billing / Invoice',
  'Room Service & Amenities',
  'Promo Codes & Offers',
  'Corporate / Group Booking',
  'Feedback & Other',
];

const FAQS = [
  {
    q: 'What are the standard check-in and check-out times?',
    a: 'Check-in begins at 2:00 PM and check-out is at 11:00 AM. Early check-in or late check-out may be requested during booking and is subject to room readiness.',
  },
  {
    q: 'How do I download my GST tax invoice?',
    a: 'Once your payment is verified, your sequential GST invoice is generated immediately. Visit the Payment Result screen or My Bookings in the Guest Portal and click Download PDF.',
  },
  {
    q: 'Can I apply a promo code after reserving a room?',
    a: 'Yes! You can apply any valid promo code directly on the Booking Checkout page before initiating payment. Taxes (CGST 6% + SGST 6%) automatically adjust to the discounted subtotal.',
  },
  {
    q: 'Who can submit a guest review?',
    a: 'To ensure genuine feedback, reviews can only be submitted by guests whose bookings have reached Checked-Out status from the My Bookings page.',
  },
];

export default function ContactPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    category: CATEGORIES[0],
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please provide a valid email address.';
    }
    if (form.phone.trim() && !/^[0-9+\-\s()]{7,18}$/.test(form.phone.trim())) {
      next.phone = 'Enter a valid phone number.';
    }
    if (form.subject.trim().length < 4) next.subject = 'Subject must be at least 4 characters.';
    if (form.message.trim().length < 15) {
      next.message = 'Please enter at least 15 characters describing your inquiry.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await supportApi.submitTicket({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        subject: form.subject.trim(),
        category: form.category,
        message: form.message.trim(),
      });
      setCreatedTicket(res);
      toast.success('Support ticket submitted!');
      setForm((prev) => ({
        ...prev,
        subject: '',
        message: '',
      }));
      setErrors({});
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit support inquiry.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Contact & Support
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          How can we help you today?
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Send our concierge or billing desk an inquiry. Logged-in guests can track replies live
          under Support Tickets in the Guest Portal.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Hotel Contact Card */}
        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-base font-bold text-slate-900">Aurelia Grand Hotel</h2>
            <p className="mt-1 text-xs text-slate-500">Flagship Hospitality & Guest Desk</p>

            <div className="mt-5 space-y-4 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Address</p>
                  <p className="text-xs text-slate-500">
                    42 MG Road, Indiranagar, Bengaluru, Karnataka 560038
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Front Desk & Billing</p>
                  <p className="text-xs text-slate-500">+91 80 4123 9900</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Email</p>
                  <p className="text-xs text-slate-500">concierge@aureliagrand.in</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-slate-900">Hours</p>
                  <p className="text-xs text-slate-500">
                    Front Desk: 24/7 · Billing & Support: 8:00 AM – 10:00 PM IST
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Support Form */}
        <div className="card p-6 lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">Submit an Inquiry / Support Ticket</h2>
          <p className="mt-1 text-xs text-slate-500">
            Receive a unique ticket reference ID immediately after submission.
          </p>

          {createdTicket ? (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold text-emerald-900">
                    Ticket Submitted Successfully
                  </p>
                  <p className="mt-1 text-xs text-emerald-800">
                    Reference ID:{' '}
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono font-bold">
                      {createdTicket.ticket_number ||
                        createdTicket.reference_id ||
                        `TKT-${createdTicket.id}`}
                    </span>
                    . Our hospitality support team will respond shortly.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Full Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Priya Sharma"
                  className="input-field"
                />
                {errors.name ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
                ) : null}
              </div>

              <div>
                <label className="label-text">Email Address *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="priya@example.com"
                  className="input-field"
                />
                {errors.email ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Phone Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="input-field"
                />
                {errors.phone ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
                ) : null}
              </div>

              <div>
                <label className="label-text">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="input-field"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-text">Subject *</label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder="Requesting GST invoice correction or room query"
                className="input-field"
              />
              {errors.subject ? (
                <p className="mt-1 text-xs text-rose-600">{errors.subject}</p>
              ) : null}
            </div>

            <div>
              <label className="label-text">Message *</label>
              <textarea
                rows={4}
                value={form.message}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Share booking ID, dates, or specific details so we can assist faster..."
                className="input-field"
              />
              {errors.message ? (
                <p className="mt-1 text-xs text-rose-600">{errors.message}</p>
              ) : null}
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className="btn-primary px-6">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting ? 'Submitting...' : 'Submit Support Ticket'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* FAQ Accordion */}
      <section className="mt-14">
        <h2 className="text-xl font-bold text-slate-900">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                      isOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </button>
                {isOpen ? (
                  <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
