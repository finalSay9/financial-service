import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import type { StaffRole } from '../types';
import { useAuth } from './AuthContext';
import { useBorrowerAuth } from './BorrowerAuthContext';

function FullScreenSpinner() {
  return (
    <div className="grid min-h-screen place-items-center text-brand-600">
      <Loader2 className="animate-spin" size={28} />
    </div>
  );
}

/** Any signed-in session (used for the forced password change page). */
export function RequireSession() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Signed in AND past the forced password change. */
export function RequireAuth() {
  const { status, mustChangePassword } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location }} />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Outlet />;
}

/** UI-level role check. The API still enforces roles; this only hides pages. */
export function RequireRole({ roles }: { roles: StaffRole[] }) {
  const { staff } = useAuth();
  if (!staff || !roles.includes(staff.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Borrower portal: signed-in borrowers only. */
export function RequireBorrower() {
  const { status } = useBorrowerAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'anon') return <Navigate to="/portal/login" replace state={{ from: location }} />;
  return <Outlet />;
}
