import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '@/store';

interface ProtectedRouteProps {
  children: React.ReactNode;
  role?: 'student' | 'teacher';
  allowPasswordReset?: boolean;
}

export function ProtectedRoute({
  children,
  role,
  allowPasswordReset = false,
}: ProtectedRouteProps) {
  const { authInitialized, isAuthenticated, user } = useStore();
  const location = useLocation();

  if (!authInitialized) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.passwordResetRequired && !allowPasswordReset) {
    return <Navigate to="/change-password" state={{ from: location }} replace />;
  }

  if (role && user?.role !== role) {
    return <Navigate to={user?.role === 'teacher' ? '/teacher' : '/structure'} replace />;
  }

  return <>{children}</>;
}

export function StudentRoleRoute({ children }: Pick<ProtectedRouteProps, 'children'>) {
  return <ProtectedRoute role="student">{children}</ProtectedRoute>;
}

export function TeacherRoleRoute({ children }: Pick<ProtectedRouteProps, 'children'>) {
  return <ProtectedRoute role="teacher">{children}</ProtectedRoute>;
}
