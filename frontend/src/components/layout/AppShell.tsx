import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '@/components/ui/Icon';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { flushOfflineQueue, pendingOfflineCount } from '@/utils/offlineQueue';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';
import { useTheme } from '@/context/ThemeContext';
import {
  QuickActionSheet,
  type QuickActionMode,
  type QuickActionPrefill,
} from './QuickActionSheet';

interface QuickActionContextValue {
  openQuickAction: (mode?: QuickActionMode, prefill?: QuickActionPrefill | null) => void;
}

const QuickActionContext = createContext<QuickActionContextValue | null>(null);

export function useQuickAction(): QuickActionContextValue {
  const ctx = useContext(QuickActionContext);
  if (!ctx) {
    throw new Error('useQuickAction debe utilizarse dentro de <AppShell>');
  }
  return ctx;
}

interface NavDestination {
  to: string;
  label: string;
  icon: string;
}

const MOBILE_LEFT_TABS: NavDestination[] = [
  { to: '/dashboard', label: 'Inicio', icon: 'home' },
  { to: '/transactions', label: 'Movimientos', icon: 'receipt_long' },
];

const MOBILE_RIGHT_TABS: NavDestination[] = [
  { to: '/analytics', label: 'Análisis', icon: 'bar_chart' },
  { to: '/ai', label: 'IA', icon: 'auto_awesome' },
];

const DESKTOP_MAIN_TABS: NavDestination[] = [
  { to: '/dashboard', label: 'Inicio', icon: 'home' },
  { to: '/transactions', label: 'Movimientos', icon: 'receipt_long' },
  { to: '/analytics', label: 'Análisis', icon: 'bar_chart' },
  { to: '/ai', label: 'Asistente IA', icon: 'auto_awesome' },
];

const DESKTOP_SECONDARY_TABS: NavDestination[] = [
  { to: '/accounts', label: 'Cuentas', icon: 'account_balance' },
  { to: '/profile', label: 'Perfil', icon: 'person' },
];

function MobileTabItem({ item }: { item: NavDestination }) {
  const { pathname } = useLocation();
  const isActive = pathname === item.to;

  return (
    <NavLink
      to={item.to}
      aria-current={isActive ? 'page' : undefined}
      className="flex flex-1 flex-col items-center justify-center gap-1 py-2 text-center"
    >
      <span className="relative flex h-8 w-14 items-center justify-center">
        {isActive && (
          <motion.span
            layoutId="bottom-nav-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 rounded-full bg-primary-container"
          />
        )}
        <Icon
          name={item.icon}
          filled={isActive}
          size={22}
          className={`relative z-10 transition-colors ${
            isActive ? 'text-on-primary-container' : 'text-text-muted'
          }`}
        />
      </span>
      <span
        className={`text-[11px] leading-none transition-colors ${
          isActive ? 'font-bold text-text-primary' : 'font-medium text-text-muted'
        }`}
      >
        {item.label}
      </span>
    </NavLink>
  );
}

function DesktopNavItem({ item }: { item: NavDestination }) {
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-full px-4 py-3 text-sm transition-colors ${
          isActive
            ? 'bg-primary-container font-bold text-on-primary-container'
            : 'font-medium text-text-muted hover:bg-surface-container-high hover:text-text-primary'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon name={item.icon} filled={isActive} size={21} />
          <span>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const queryClient = useQueryClient();
  const [pendingOffline, setPendingOffline] = useState(pendingOfflineCount);

  // Cola sin conexión: sincronizar al abrir y cuando vuelve la red
  useEffect(() => {
    const sync = async () => {
      const synced = await flushOfflineQueue();
      setPendingOffline(pendingOfflineCount());
      if (synced > 0) {
        await invalidateFinancialQueries(queryClient);
        toast.success(
          synced === 1
            ? 'Movimiento sin conexión sincronizado'
            : `${synced} movimientos sin conexión sincronizados`,
        );
      }
    };
    const onQueueChanged = () => setPendingOffline(pendingOfflineCount());
    void sync();
    window.addEventListener('online', sync);
    window.addEventListener('lamna:offline-queue-changed', onQueueChanged);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('lamna:offline-queue-changed', onQueueChanged);
    };
  }, [queryClient]);

  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [quickActionMode, setQuickActionMode] = useState<QuickActionMode>('GASTO');
  const [quickActionPrefill, setQuickActionPrefill] = useState<QuickActionPrefill | null>(null);
  const { mode, resolvedTheme, cycleMode } = useTheme();
  const location = useLocation();

  const openQuickAction = useCallback(
    (nextMode: QuickActionMode = 'GASTO', prefill: QuickActionPrefill | null = null) => {
      setQuickActionMode(prefill?.mode ?? nextMode);
      setQuickActionPrefill(prefill);
      setQuickActionOpen(true);
    },
    [],
  );

  const handleOpenChange = useCallback((open: boolean) => {
    setQuickActionOpen(open);
    if (!open) {
      setQuickActionPrefill(null);
    }
  }, []);

  const contextValue = useMemo(() => ({ openQuickAction }), [openQuickAction]);

  const themeLabel =
    mode === 'system'
      ? `Tema: Sistema (${resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'})`
      : mode === 'dark'
        ? 'Tema: Oscuro'
        : 'Tema: Claro';

  const themeIcon = mode === 'system' ? 'contrast' : mode === 'dark' ? 'dark_mode' : 'light_mode';

  return (
    <QuickActionContext.Provider value={contextValue}>
      <div className="min-h-dvh w-full overflow-x-hidden text-text-primary">
        {/* Sidebar / Navigation Rail fijo en escritorio (>= 768px) */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between bg-surface-container px-4 py-6 md:flex">
          <div className="flex flex-col gap-6">
            <NavLink to="/dashboard" className="flex items-center gap-3 px-2">
              <img
                src="/icons/logo-transparente.svg?v=4"
                alt="Lamna"
                width={34}
                height={34}
                className="h-8.5 w-8.5"
              />
              <span className="text-xl font-bold tracking-tight">Lamna</span>
            </NavLink>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => openQuickAction('GASTO')}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95"
            >
              <Icon name="add" size={20} />
              <span>Nuevo movimiento</span>
            </motion.button>

            <nav aria-label="Navegación principal" className="flex flex-col gap-1">
              {DESKTOP_MAIN_TABS.map((item) => (
                <DesktopNavItem key={item.to} item={item} />
              ))}
            </nav>

            <div className="flex flex-col gap-1 pt-2">
              <span className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Tu espacio
              </span>
              {DESKTOP_SECONDARY_TABS.map((item) => (
                <DesktopNavItem key={item.to} item={item} />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={cycleMode}
            className="flex w-full cursor-pointer items-center gap-3 rounded-full bg-surface-container-high px-4 py-2.5 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
          >
            <Icon name={themeIcon} size={18} className="text-primary" />
            <span className="truncate">{themeLabel}</span>
          </button>
        </aside>

        {/* Contenido principal con transición entre páginas */}
        <main className="min-h-dvh w-full overflow-x-clip pt-safe pb-32 md:pl-64 md:pb-10">
          <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 md:py-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -28 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Bottom Navigation flotante de cristal en móvil (< 768px) con FAB central lima */}
        <nav
          aria-label="Navegación inferior"
          className="fixed inset-x-3 bottom-3 z-40 md:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="mx-auto grid h-17 max-w-md grid-cols-5 items-center rounded-[28px] bg-surface-container/85 px-2 shadow-card-elevated ring-1 ring-white/40 backdrop-blur-xl dark:ring-white/10">
            {MOBILE_LEFT_TABS.map((item) => (
              <MobileTabItem key={item.to} item={item} />
            ))}

            <div className="flex items-center justify-center">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => openQuickAction('GASTO')}
                aria-label="Nueva operación rápida"
                className="relative -mt-7 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent/80 text-on-accent shadow-[0_10px_24px_-8px_var(--accent)] ring-4 ring-surface"
              >
                <Icon name="add" size={28} weight={600} />
                {pendingOffline > 0 && (
                  <span
                    title={`${pendingOffline} movimiento(s) esperando conexión`}
                    className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-on-danger ring-2 ring-surface"
                  >
                    {pendingOffline}
                  </span>
                )}
              </motion.button>
            </div>

            {MOBILE_RIGHT_TABS.map((item) => (
              <MobileTabItem key={item.to} item={item} />
            ))}
          </div>
        </nav>

        {/* Bottom Sheet vaul de Acción Rápida */}
        <QuickActionSheet
          open={quickActionOpen}
          onOpenChange={handleOpenChange}
          initialMode={quickActionMode}
          prefill={quickActionPrefill}
        />
      </div>
    </QuickActionContext.Provider>
  );
}
