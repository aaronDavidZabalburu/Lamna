import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { accountsApi, analyticsApi, categoriesApi } from '@/api';
import { CategoriesSheet } from '@/components/profile/CategoriesSheet';
import { InstallPwaBanner } from '@/components/pwa/InstallPwaBanner';
import { Icon } from '@/components/ui/Icon';
import { CabeceraPagina, HojaPagina, Pagina } from '@/components/layout/Pagina';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import { formatCurrency } from '@/utils/formatters';

const THEME_MODES: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: 'light', label: 'Claro', icon: 'light_mode' },
  { mode: 'dark', label: 'Oscuro', icon: 'dark_mode' },
  { mode: 'system', label: 'Sistema', icon: 'contrast' },
];

function resolveHealthStatus(
  savingsRate: number | null,
  totalIncome: number,
  totalExpenses: number,
): { label: string; description: string; badgeClass: string; ringColor: string } {
  if (totalIncome === 0 && totalExpenses === 0) {
    return {
      label: 'Sin movimientos',
      description: 'Registra tus primeros ingresos y gastos de este mes para calcular tu salud financiera.',
      badgeClass: 'bg-surface-container-highest text-text-muted',
      ringColor: 'var(--text-muted)',
    };
  }
  if (savingsRate === null) {
    // Ingresos demasiado pequeños para que la tasa tenga sentido
    // (p. ej. cuenta creada con saldo inicial y sin ingresos registrados)
    return {
      label: 'Sin base de ingresos',
      description:
        'Aún no hay ingresos suficientes este mes para calcular tu tasa de ahorro. Cuando registres tu nómina u otros ingresos, aquí verás tu porcentaje.',
      badgeClass: 'bg-surface-container-highest text-text-muted',
      ringColor: 'var(--text-muted)',
    };
  }
  if (savingsRate >= 25) {
    return {
      label: 'Excelente',
      description: 'Estás reservando más del 25% de tus ingresos este mes. Gran ritmo de ahorro.',
      badgeClass: 'bg-primary-container text-on-primary-container',
      ringColor: 'var(--primary)',
    };
  }
  if (savingsRate >= 10) {
    return {
      label: 'Equilibrada',
      description: 'Mantienes un ahorro mensual sólido y controlado frente a tus gastos.',
      badgeClass: 'bg-primary-container text-on-primary-container',
      ringColor: 'var(--primary)',
    };
  }
  if (savingsRate > 0) {
    return {
      label: 'Ajustada',
      description: 'Cierras el mes en positivo, pero con margen estrecho de ahorro.',
      badgeClass: 'bg-surface-container-highest text-text-primary',
      ringColor: 'var(--primary)',
    };
  }
  return {
    label: 'En negativo',
    description: 'Tus gastos superan tus ingresos en lo que va de mes. Revisa tu desglose en Análisis.',
    badgeClass: 'bg-danger-container text-on-danger-container',
    ringColor: 'var(--danger)',
  };
}

export function ProfilePage() {
  const { user, logout, isLoggingOut } = useAuth();
  const { mode, setMode } = useTheme();
  const { hideBalances, toggleHideBalances } = usePrivacy();
  const navigate = useNavigate();

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const monthAnalyticsQuery = useQuery({
    queryKey: ['analytics', 'month', 'profile-health'],
    queryFn: ({ signal }) => analyticsApi.get({ period: 'month' }, signal),
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: ({ signal }) => accountsApi.list(signal),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
    staleTime: 10 * 60 * 1000,
  });

  const analytics = monthAnalyticsQuery.data;
  const savingsRate = analytics?.savingsRate ?? null;
  const clampedRate = Math.max(0, Math.min(100, savingsRate ?? 0));
  const health = resolveHealthStatus(
    savingsRate,
    analytics?.totalIncome ?? 0,
    analytics?.totalExpenses ?? 0,
  );

  // Anillo circular SVG (r = 38, circunferencia = 2πr)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedRate / 100);

  const accountsCount = accountsQuery.data?.length ?? 0;
  const customCatCount = (categoriesQuery.data?.categories ?? []).filter((c) => !c.system).length;

  const handleConfirmLogout = async () => {
    await logout();
    setLogoutDialogOpen(false);
    toast('Sesión cerrada correctamente');
    navigate('/', { replace: true });
  };

  return (
    <>
      <Pagina>
        <CabeceraPagina titulo="Perfil">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 flex flex-col items-center gap-3 text-center"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-28 w-28 rounded-full object-cover shadow-card-elevated ring-4 ring-accent/70"
              />
            ) : (
              <span className="flex h-28 w-28 items-center justify-center rounded-full bg-white/15 text-4xl font-extrabold text-white ring-4 ring-accent/70 backdrop-blur-sm">
                {user?.name?.charAt(0).toUpperCase() ?? 'L'}
              </span>
            )}
            <div>
              <p className="text-3xl font-extrabold tracking-tight text-white">
                {user?.name ?? 'Usuario Lamna'}
              </p>
              <p className="mt-1 text-sm font-medium text-white/70">{user?.email}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
              <Icon name="verified_user" size={15} className="text-accent" />
              Sesión verificada con Google
            </span>
          </motion.div>
        </CabeceraPagina>
        <HojaPagina>
        {/* Tarjeta de Salud Financiera del mes con anillo SVG minimalista */}
        <div className="flex flex-col gap-4 rounded-[24px] bg-surface-container p-5 shadow-card ring-1 ring-white/40 dark:ring-white/5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight">Salud financiera del mes</h2>
              <p className="text-xs text-text-muted">Tasa de ahorro sobre ingresos del mes actual</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${health.badgeClass}`}>
              {health.label}
            </span>
          </div>

          {monthAnalyticsQuery.isPending ? (
            <div className="h-24 animate-pulse rounded-[20px] bg-surface-container-high" />
          ) : (
            <div className="flex items-center gap-5">
              {/* Anillo SVG */}
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg viewBox="0 0 92 92" className="h-28 w-28 -rotate-90" aria-hidden="true">
                  <circle
                    cx="46"
                    cy="46"
                    r={radius}
                    fill="none"
                    stroke="var(--surface-container-highest)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={radius}
                    fill="none"
                    stroke={health.ringColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={hideBalances ? circumference : dashOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute text-xl font-extrabold tabular-nums text-text-primary">
                  {hideBalances ? '••%' : savingsRate === null ? '—' : `${savingsRate.toFixed(0)}%`}
                </span>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-xs leading-relaxed text-text-muted">{health.description}</p>
                {analytics && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-[16px] bg-surface-container-high px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-text-muted">Ingresos</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-primary">
                        {formatCurrency(analytics.totalIncome, hideBalances)}
                      </p>
                    </div>
                    <div className="rounded-[16px] bg-surface-container-high px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-text-muted">Gastos</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-danger">
                        {formatCurrency(analytics.totalExpenses, hideBalances)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Banner PWA */}
        <InstallPwaBanner />

        {/* Tarjeta tonal de Ajustes */}
        <div className="flex flex-col gap-3 rounded-[24px] bg-surface-container p-5 shadow-card ring-1 ring-white/40 dark:ring-white/5 sm:p-6">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-text-muted">
            Ajustes y gestión
          </h2>

          {/* Acceso a Mis Cuentas */}
          <Link
            to="/accounts"
            className="flex items-center justify-between gap-3 rounded-[20px] bg-surface-container-high px-4 py-3.5 transition-colors hover:bg-surface-container-highest"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
                <Icon name="account_balance" filled size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold text-text-primary">Mis Cuentas</p>
                <p className="text-xs text-text-muted">
                  {accountsCount === 1 ? '1 cuenta activa' : `${accountsCount} cuentas activas`} · Bancos e invitaciones
                </p>
              </div>
            </div>
            <Icon name="chevron_right" size={20} className="text-text-muted" />
          </Link>

          {/* Acceso a Mis Categorías */}
          <button
            type="button"
            onClick={() => setCategoriesOpen(true)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] bg-surface-container-high px-4 py-3.5 text-left transition-colors hover:bg-surface-container-highest"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
                <Icon name="category" filled size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold text-text-primary">Mis Categorías</p>
                <p className="text-xs text-text-muted">
                  {customCatCount === 0
                    ? 'Personaliza iconos y colores propios'
                    : `${customCatCount} ${customCatCount === 1 ? 'categoría personalizada' : 'categorías personalizadas'}`}
                </p>
              </div>
            </div>
            <Icon name="chevron_right" size={20} className="text-text-muted" />
          </button>

          {/* Selector Apariencia */}
          <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container-high p-4">
            <div className="flex items-center gap-2">
              <Icon name="palette" size={18} className="text-primary" />
              <span className="text-sm font-semibold">Apariencia</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-full bg-surface-container p-1">
              {THEME_MODES.map((opt) => {
                const active = mode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setMode(opt.mode)}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <Icon name={opt.icon} filled={active} size={17} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Switch Ocultar saldos */}
          <div className="flex items-center justify-between gap-4 rounded-[20px] bg-surface-container-high px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
                <Icon name={hideBalances ? 'visibility_off' : 'visibility'} filled={hideBalances} size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">Ocultar saldos</p>
                <p className="text-xs text-text-muted">Muestra •••• € en toda la aplicación</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideBalances}
              onClick={toggleHideBalances}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full px-1 transition-colors ${
                hideBalances ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`h-6 w-6 rounded-full transition-transform ${
                  hideBalances ? 'translate-x-6 bg-on-primary' : 'translate-x-0 bg-text-muted'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Badge de autoría + Política de privacidad */}
        <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container px-5 py-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-4 py-2 text-xs font-semibold text-text-primary">
            <Icon name="code" size={16} className="text-primary" />
            <span>Construida con Inteligencia Artificial · Orquestada por un estudiante de 2º DAW</span>
          </div>
          <a
            href="/privacidad"
            className="text-xs font-medium text-text-muted hover:text-text-primary"
          >
            Política de privacidad
          </a>
        </div>

        {/* Botón destacado Cerrar sesión */}
        <button
          type="button"
          onClick={() => setLogoutDialogOpen(true)}
          className="inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-6 text-sm font-semibold text-on-danger-container transition-opacity hover:opacity-90"
        >
          <Icon name="logout" size={20} />
          <span>Cerrar sesión</span>
        </button>
        </HojaPagina>
      </Pagina>

      {/* Bottom Sheet de Categorías Personalizadas */}
      <CategoriesSheet open={categoriesOpen} onOpenChange={setCategoriesOpen} />

      {/* Diálogo Material 3 de confirmación de cierre de sesión */}
      <AnimatePresence>
        {logoutDialogOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isLoggingOut && setLogoutDialogOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="relative z-10 flex w-full max-w-sm flex-col gap-5 rounded-[24px] bg-surface-container-high p-6 text-center"
            >
              <div className="flex flex-col items-center gap-2.5">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-container text-on-danger-container">
                  <Icon name="logout" size={24} />
                </span>
                <h2 id="logout-confirm-title" className="text-xl font-bold tracking-tight">
                  ¿Cerrar sesión?
                </h2>
                <p className="text-sm text-text-muted">
                  Se cerrará tu sesión activa en este dispositivo y volverás a la página de inicio.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setLogoutDialogOpen(false)}
                  className="h-12 cursor-pointer rounded-full bg-surface-container-highest text-sm font-semibold text-text-primary disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => void handleConfirmLogout()}
                  className="h-12 cursor-pointer rounded-full bg-danger text-sm font-semibold text-on-danger disabled:opacity-60"
                >
                  {isLoggingOut ? 'Saliendo…' : 'Cerrar sesión'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
