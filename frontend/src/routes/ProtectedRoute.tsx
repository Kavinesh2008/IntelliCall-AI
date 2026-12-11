import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '../constants/enums';
import { canEmployeeMakeCalls } from '../constants/permissions';
import { useAuth } from '../contexts/AuthContext';
import { PageSkeleton } from '../components/common/LoadingSkeleton';
import { ForbiddenPage } from '../pages/errors/ForbiddenPage';

export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#B1C2D2] p-8">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};

export const RoleRoute: React.FC<{ allowedRoles: UserRole[]; label?: string }> = ({
  allowedRoles,
  label,
}) => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user || !allowedRoles.includes(user.role)) {
    return <ForbiddenPage requiredLabel={label} />;
  }

  return <Outlet />;
};

export const CallingAccessRoute: React.FC = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!canEmployeeMakeCalls(user)) {
    return (
      <ForbiddenPage requiredLabel="Calling Workspace (requires Telecaller role or Employee calling permission with an assigned extension)" />
    );
  }

  return <Outlet />;
};
