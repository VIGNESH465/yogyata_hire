import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { LoadingState } from '../components/common/LoadingState';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: ReactNode;
}

/**
 * Role-separated route guard backed by AuthContext (/auth/me JWT verification).
 * Pending recruiters can only access /recruiter/profile until approved.
 */
export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-muted p-6">
        <LoadingState label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname, role: allowedRole }} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  if (
    user.role === 'recruiter' &&
    user.approvalStatus === 'pending' &&
    !location.pathname.startsWith('/recruiter/profile')
  ) {
    return <Navigate to="/recruiter/profile" replace />;
  }

  return <>{children}</>;
}
