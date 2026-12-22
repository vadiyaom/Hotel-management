import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Loader2, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@hotel.com', password: 'Password@123' },
  { label: 'Staff', email: 'staff@hotel.com', password: 'Password@123' },
  { label: 'Guest', email: 'guest@hotel.com', password: 'Password@123' },
];

export default function LoginPage() {
  const { login, isAuthenticated, isAdmin, isStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    const dest = isAdmin || isStaff ? '/admin' : '/guest/bookings';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${user?.full_name || 'Guest'}!`);
      const fromPath = location.state?.from?.pathname;
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else {
        const r = String(user?.role || '').toLowerCase();
        navigate(r === 'admin' || r === 'staff' || r === 'receptionist' ? '/admin' : '/guest/bookings', {
          replace: true,
        });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid email or password.'));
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
        <div className="text-center">
          <h1 className="text-xl font-bold text-slate-900">Sign in to your account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access bookings, GST invoices, or hotel operations.
          </p>
        </div>

        {/* Demo Credential Quick-Fill */}
        <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
            Quick-Fill Demo Credentials
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                  toast.success(`Filled ${acc.label} demo credentials`);
                }}
                className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label-text">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field pl-9"
                required
              />
            </div>
          </div>

          <div>
            <label className="label-text">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pl-9"
                required
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Create Guest Account
          </Link>
        </p>
      </div>
    </div>
  );
}
