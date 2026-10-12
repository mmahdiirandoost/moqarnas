import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';

/**
 * Redirect to /login if not authenticated.
 * Optionally restrict to specific roles.
 *
 * Usage:
 *   useAuth();                          // any authenticated user
 *   useAuth(['admin', 'designer']);     // only these roles
 */
export function useAuth(allowedRoles = null) {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user?.role)) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, isLoading, user, allowedRoles, navigate]);

  return { user, isAuthenticated, isLoading };
}

/**
 * Returns true if the current user has at least one of the given roles.
 */
export function useHasRole(...roles) {
  const { user } = useAuthStore();
  return roles.includes(user?.role);
}
