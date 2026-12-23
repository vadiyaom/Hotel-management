import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, Loader2, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import authApi from '../api/authApi.js';
import { getErrorMessage } from '../api/client.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [devResetUrl, setDevResetUrl] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(
        res?.message ||
          'If an account exists for that email, a password reset link has been sent.',
      );
      setDevResetUrl(res?.dev_reset_url || '');
      setSubmitted(true);
      toast.success('Password reset request received.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not process password reset request.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <Link to="/" className="mb-8 flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <Building2 className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold tracking-tight text-slate-900">Aurelia Grand</span>
      </Link>

      <div className="card w-full max-w-md p-8">
        {submitted ? (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h1 className="mt-4 text-xl font-bold text-slate-900">Check your email</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{message}</p>
            <p className="mt-2 text-xs text-slate-400">
              Reset links expire in 30 minutes and can only be used once.
            </p>

            {devResetUrl ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-900">
                <p className="font-semibold">Dev Mode Reset Link:</p>
                <a
                  href={devResetUrl}
                  className="mt-1 block break-all font-mono text-indigo-700 underline"
                >
                  {devResetUrl}
                </a>
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-2.5">
              <Link to="/login" className="btn-primary w-full py-2.5">
                Back to Sign In
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setDevResetUrl('');
                }}
                className="btn-secondary w-full py-2 text-xs"
              >
                Try another email
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center">
              <h1 className="text-xl font-bold text-slate-900">Forgot your password?</h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your account email and we&apos;ll send you a secure reset link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="forgot-email" className="label-text">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input-field pl-9"
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {loading ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>
            </form>

            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
