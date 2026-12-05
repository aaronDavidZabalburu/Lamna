import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './useAuth';

const GUARD_STATE_KEY = 'lamnaExitGuard';

function hasGuardState(): boolean {
  const state = window.history.state as Record<string, unknown> | null;
  return Boolean(state && state[GUARD_STATE_KEY] === true);
}

/**
 * Protege el intento de salir hacia atrás desde la ruta raíz /dashboard.
 * Muestra un diálogo Material 3 permitiendo quedarse, salir sin cerrar sesión o cerrar sesión.
 */
export function useBackExitGuard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, isLoggingOut } = useAuth();

  const isDashboardRoot = location.pathname === '/dashboard';
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const allowExitRef = useRef(false);

  useEffect(() => {
    if (!isDashboardRoot) {
      setIsDialogOpen(false);
      return;
    }

    allowExitRef.current = false;

    if (!hasGuardState()) {
      window.history.pushState(
        { ...(window.history.state as Record<string, unknown> | null), [GUARD_STATE_KEY]: true },
        '',
        window.location.href,
      );
    }

    const handlePopState = () => {
      if (allowExitRef.current) {
        return;
      }
      setIsDialogOpen(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isDashboardRoot]);

  const stay = useCallback(() => {
    setIsDialogOpen(false);
    if (isDashboardRoot && !hasGuardState()) {
      window.history.pushState(
        { ...(window.history.state as Record<string, unknown> | null), [GUARD_STATE_KEY]: true },
        '',
        window.location.href,
      );
    }
  }, [isDashboardRoot]);

  const leaveWithoutLogout = useCallback(() => {
    allowExitRef.current = true;
    setIsDialogOpen(false);
    window.history.back();
  }, []);

  const logoutAndLeave = useCallback(async () => {
    allowExitRef.current = true;
    await logout();
    setIsDialogOpen(false);
    navigate('/', { replace: true });
  }, [logout, navigate]);

  return {
    isDialogOpen,
    isLoggingOut,
    stay,
    leaveWithoutLogout,
    logoutAndLeave,
  };
}
