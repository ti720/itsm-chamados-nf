import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { canAccess } from '@/lib/rbac';

/**
 * Wraps a page component and redirects to "/" if the user's role
 * is not allowed to access the current path.
 */
export default function RouteGuard({ user, children }) {
  const location = useLocation();
  const role = user?.role || 'user';

  if (user?.acesso_somente_saida && !['/', '/pedido-saida'].includes(location.pathname)) {
    return <Navigate to="/" replace />;
  }

  if (!canAccess(role, location.pathname)) {
    return <Navigate to="/" replace />;
  }

  return children;
}