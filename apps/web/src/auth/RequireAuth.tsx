import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Role, useAuth } from './AuthContext';

/** Logged-in only; with `roles`, also role-restricted. (UI convenience: the gateway enforces the real rules.) */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <p role="alert">You do not have access to this page.</p>;
  return <>{children}</>;
}
