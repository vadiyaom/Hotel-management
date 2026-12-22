import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen label="Checking session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());
    const userRoleMatches =
      normalizedAllowed.includes(role) ||
      (role === 'receptionist' && normalizedAllowed.includes('staff'));

    if (!userRoleMatches) {
      return (
        <div className="mx-auto max-w-lg py-16 text-center">
          <div className="card p-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">Access Restricted</h2>
            <p className="mt-2 text-sm text-slate-600">
              Your account role (<strong className="uppercase">{role || 'guest'}</strong>) does not
              have permission to view this page.
            </p>
            <Link to="/" className="btn-primary mt-6 inline-flex">
              Return Home
            </Link>
          </div>
        </div>
      );
    }
  }

  return children;
}
