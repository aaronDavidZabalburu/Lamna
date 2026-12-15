import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { banksApi, dashboardApi, type BankInfo, type DashboardResponse, type TransactionResponse } from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { BackExitDialog } from '@/components/layout/BackExitDialog';
import { useQuickAction } from '@/components/layout/AppShell';
import type { QuickActionMode } from '@/components/layout/QuickActionSheet';
import { InstallPwaBanner } from '@/components/pwa/InstallPwaBanner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import { useBackExitGuard } from '@/hooks/useBackExitGuard';
import {
  formatCurrency,
  formatRelativeDate,
  formatSignedCurrency,
  formatVariationPercent,
  getCategoryIcon,
  getTimeGreeting,
} from '@/utils/formatters';

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5 animate-pulse" aria-busy="true" aria-label="Cargando panel financiero">
      <div className="h-44 w-full rounded-[24px] bg-surface-container-high" />
      <div className="h-32 w-full rounded-[24px] bg-surface-container-high" />
      <div className="grid grid-cols-2 gap-3.5">
        <div className="h-28 rounded-[20px] bg-surface-container-high" />
        <div className="h-28 rounded-[20px] bg-surface-container-high" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        <div className="h-32 w-44 shrink-0 rounded-[20px] bg-surface-container-high" />
        <div className="h-32 w-44 shrink-0 rounded-[20px] bg-surface-container-high" />
        <div className="h-32 w-44 shrink-0 rounded-[20px] bg-surface-container-high" />
      </div>
      <div className="flex flex-col gap-3 rounded-[24px] bg-surface-container p-5">
        {[1, 2, 3].map((row) => (
          <div key={row} className="h-14 rounded-2xl bg-surface-container-high" />
        ))}
      </div>
    </div>
  );
}

function TransactionRow({
  tx,
  bankMap,
  hideBalances,
}: {
  tx: TransactionResponse;
  bankMap: Map<string, BankInfo>;
  hideBalances: boolean;
}) {
  const bankInfo = tx.accountBankCode ? bankMap.get(tx.accountBankCode) : undefined;
  const isIncome = tx.type === 'INGRESO';
  const isExpense = tx.type === 'GASTO';
  const amountText = isIncome
    ? formatSignedCurrency(tx.amount, '+', hideBalances)
    : isExpense
      ? formatSignedCurrency(tx.amount, '-', hideBalances)
      : formatCurrency(tx.amount, hideBalances);

  const amountColor = isIncome
    ? 'text-primary'
    : isExpense
      ? 'text-danger'
      : 'text-text-primary';

  const dateLabel = formatRelativeDate(tx.date);
  const subtitle = [tx.accountName, dateLabel].filter(Boolean).join(' · ');

  return (
    <Link
      to="/transactions"
      className="flex items-center justify-between gap-3 rounded-[18px] px-2 py-2.5 transition-colors hover:bg-surface-container-high active:bg-surface-container-high"
    >
      <div className="flex min-w-0 items-center gap-3">
        {tx.accountBankCode ? (
          <BankLogo
            bankCode={tx.accountBankCode}
            brandColor={bankInfo?.brandColor}
            bankName={bankInfo?.name ?? tx.accountName}
            size="sm"
          />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-container-high text-primary">
            <Icon name={getCategoryIcon(tx.category)} filled size={20} />
          </span>
        )}

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text-primary">{tx.concept}</p>
          <p className="truncate text-xs text-text-muted">{subtitle || tx.category}</p>
        </div>
      </div>

      <span className={`shrink-0 text-sm font-bold tabular-nums ${amountColor}`}>{amountText}</span>
    </Link>
  );
}

/**
 * Tarjeta «¿Cómo voy este mes?»: ritmo de gasto frente al mes transcurrido.
 * Con ingresos suficientes compara % de ingresos gastado vs % de mes;
 * sin ellos, enseña el gasto medio diario y la proyección de cierre.
 */
function ComoVoyCard({
  data,
  hideBalances,
}: {
  data: DashboardResponse;
  hideBalances: boolean;
}) {
  const hoy = new Date();
  const dia = hoy.getDate();
  const diasMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const pctMes = (dia / diasMes) * 100;
  const gastoDiario = dia > 0 ? data.monthlyExpenses / dia : 0;
  const proyeccion = gastoDiario * diasMes;
  const conIngresos = data.monthlyIncome >= 50;
  const pctIngresos = conIngresos ? (data.monthlyExpenses / data.monthlyIncome) * 100 : null;

  const tonoBarra =
    pctIngresos === null
      ? 'primary'
      : pctIngresos > 100
        ? 'danger'
        : pctIngresos > pctMes + 15
          ? 'ambar'
          : 'primary';

  const frase = hideBalances
    ? 'Activa la visibilidad de saldos para ver tu ritmo del mes.'
    : conIngresos
      ? `Has gastado el ${Math.round(pctIngresos ?? 0)}% de tus ingresos con el ${Math.round(pctMes)}% del mes transcurrido.`
      : `Gasto medio de ${formatCurrency(gastoDiario, false)} al día en lo que va de mes.`;

  return (
    <Card variant="elevated" animada retardo={0.08} className="card-glow flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="speed" size={18} />
          </span>
          ¿Cómo voy este mes?
        </h2>
        <Chip variant="neutral">
          Día {dia} de {diasMes}
        </Chip>
      </div>

      <p className="text-sm leading-relaxed text-text-muted">{frase}</p>

      <div className="flex flex-col gap-1.5">
        <ProgressBar
          valor={hideBalances ? 0 : (pctIngresos ?? pctMes)}
          tono={tonoBarra}
          etiqueta="Ritmo de gasto del mes"
        />
        <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
          <span>{conIngresos ? 'Ingresos gastados' : 'Mes transcurrido'}</span>
          <span className="tabular-nums">
            {hideBalances ? '••%' : `${Math.round(pctIngresos ?? pctMes)}%`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[16px] bg-surface-container-high px-3.5 py-3">
          <p className="text-[11px] font-medium text-text-muted">Gasto medio al día</p>
          <p className="mt-0.5 text-base font-bold tabular-nums">
            {formatCurrency(gastoDiario, hideBalances)}
          </p>
        </div>
        <div className="rounded-[16px] bg-surface-container-high px-3.5 py-3">
          <p className="text-[11px] font-medium text-text-muted">Proyección de cierre</p>
          <p className="mt-0.5 text-base font-bold tabular-nums">
            {formatCurrency(proyeccion, hideBalances)}
          </p>
        </div>
      </div>
    </Card>
  );
}

/**
 * Acciones rápidas circulares bajo el balance (referencias v3):
 * gasto, ingreso, transferencia y escaneo de ticket en un toque.
 */
function AccionesRapidas() {
  const { openQuickAction } = useQuickAction();
  const acciones: Array<{ mode: QuickActionMode; label: string; icon: string }> = [
    { mode: 'GASTO', label: 'Gasto', icon: 'arrow_upward' },
    { mode: 'INGRESO', label: 'Ingreso', icon: 'arrow_downward' },
    { mode: 'TRANSFER', label: 'Transferir', icon: 'swap_horiz' },
    { mode: 'TICKET', label: 'Ticket', icon: 'document_scanner' },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="grid grid-cols-4 gap-3"
      aria-label="Acciones rápidas"
    >
      {acciones.map((accion) => (
        <motion.button
          key={accion.mode}
          type="button"
          whileTap={{ scale: 0.93 }}
          onClick={() => openQuickAction(accion.mode)}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-[20px] bg-surface-container px-2 py-3.5 shadow-card ring-1 ring-white/40 transition-colors hover:bg-surface-container-high dark:ring-white/5"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
            <Icon name={accion.icon} size={21} />
          </span>
          <span className="text-xs font-semibold text-text-primary">{accion.label}</span>
        </motion.button>
      ))}
    </motion.section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { resolvedTheme, setMode } = useTheme();
  const { hideBalances, toggleHideBalances } = usePrivacy();
  const backGuard = useBackExitGuard();

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => dashboardApi.get(signal),
  });

  const banksQuery = useQuery({
    queryKey: ['banks'],
    queryFn: ({ signal }) => banksApi.list(undefined, signal),
    staleTime: 30 * 60 * 1000,
  });

  const bankMap = useMemo(() => {
    const map = new Map<string, BankInfo>();
    for (const bank of banksQuery.data ?? []) {
      map.set(bank.code, bank);
    }
    return map;
  }, [banksQuery.data]);

  const data = dashboardQuery.data;
  const greeting = getTimeGreeting(user?.name);
  const variation = data?.balanceVariationPercent ?? null;
  const variationIcon =
    variation === null || variation === 0
      ? 'remove'
      : variation > 0
        ? 'trending_up'
        : 'trending_down';

  return (
    <>
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* 1. Header ligero */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{greeting}</h1>
            <p className="mt-0.5 text-xs font-medium text-text-muted sm:text-sm">
              Resumen de tus finanzas al instante
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="surface"
              size="icon"
              onClick={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="text-text-muted hover:text-text-primary"
            >
              <Icon name={resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'} size={20} />
            </Button>

            <Link
              to="/profile"
              aria-label="Ir a mi perfil"
              className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary-container text-sm font-bold text-on-primary-container shadow-card transition-transform active:scale-95"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{user?.name?.charAt(0).toUpperCase() ?? 'L'}</span>
              )}
            </Link>
          </div>
        </header>

        {/* 2. Banner de instalación PWA (sutil, auto-oculto si ya está instalada o descartada) */}
        <InstallPwaBanner />

        {/* Estados de carga y error */}
        {dashboardQuery.isPending && <DashboardSkeleton />}

        {dashboardQuery.isError && (
          <Card animada className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2.5 text-danger">
              <Icon name="error" filled size={22} />
              <h2 className="text-base font-bold">No pudimos cargar tu resumen</h2>
            </div>
            <p className="text-sm text-text-muted">
              Comprueba tu conexión e inténtalo de nuevo. Tus datos permanecen seguros.
            </p>
            <Button onClick={() => dashboardQuery.refetch()}>
              <Icon name="refresh" size={18} />
              <span>Reintentar</span>
            </Button>
          </Card>
        )}

        {data && (
          <>
            {/* 3. Tarjeta Hero de Balance Total */}
            <Card variant="hero" radius="lg" padding="lg" animada className="flex flex-col gap-4">
              {/* Halo decorativo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-black/15 blur-2xl"
              />

              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium opacity-85">Balance total</span>
                  <button
                    type="button"
                    onClick={toggleHideBalances}
                    aria-label={hideBalances ? 'Mostrar importes' : 'Ocultar importes'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 backdrop-blur-sm transition-colors hover:bg-white/25"
                  >
                    <Icon name={hideBalances ? 'visibility_off' : 'visibility'} size={18} />
                  </button>
                </div>

                {variation !== null && (
                  <Chip variant="glass" className="px-3 py-1 text-xs">
                    <Icon name={variationIcon} size={15} />
                    <span>{formatVariationPercent(variation)} vs. mes ant.</span>
                  </Chip>
                )}
              </div>

              <div className="relative text-[2.6rem] font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl">
                {hideBalances ? (
                  <span>•••• €</span>
                ) : (
                  <NumberFlow
                    value={data.totalBalance}
                    locales="es-ES"
                    format={{ style: 'currency', currency: 'EUR' }}
                  />
                )}
              </div>

              <div className="relative flex flex-wrap items-center gap-2 text-xs opacity-90">
                <span>
                  {data.accounts.length === 1
                    ? '1 cuenta activa'
                    : `${data.accounts.length} cuentas activas`}
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  Neto del mes:{' '}
                  <strong className="font-semibold">
                    {formatCurrency(data.monthlyNet, hideBalances)}
                  </strong>
                </span>
              </div>
            </Card>

            {/* 3b. Acciones rápidas */}
            <AccionesRapidas />

            {/* 4. ¿Cómo voy este mes? */}
            <ComoVoyCard data={data} hideBalances={hideBalances} />

            {/* 5. Resumen rápido del mes (2 tarjetas lado a lado) */}
            <section className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <Card radius="sm" padding="sm" animada retardo={0.14} className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="arrow_downward" size={18} />
                  </span>
                  {data.incomeVariationPercent !== null && (
                    <Chip variant="primary">
                      {formatVariationPercent(data.incomeVariationPercent)}
                    </Chip>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-text-muted">Ingresos del mes</p>
                  <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-text-primary sm:text-xl">
                    {hideBalances ? (
                      '•••• €'
                    ) : (
                      <NumberFlow
                        value={data.monthlyIncome}
                        locales="es-ES"
                        format={{ style: 'currency', currency: 'EUR' }}
                      />
                    )}
                  </p>
                </div>
              </Card>

              <Card radius="sm" padding="sm" animada retardo={0.2} className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-danger-container text-on-danger-container">
                    <Icon name="arrow_upward" size={18} />
                  </span>
                  {data.expensesVariationPercent !== null && (
                    <Chip variant="danger">
                      {formatVariationPercent(data.expensesVariationPercent)}
                    </Chip>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-text-muted">Gastos del mes</p>
                  <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-text-primary sm:text-xl">
                    {hideBalances ? (
                      '•••• €'
                    ) : (
                      <NumberFlow
                        value={data.monthlyExpenses}
                        locales="es-ES"
                        format={{ style: 'currency', currency: 'EUR' }}
                      />
                    )}
                  </p>
                </div>
              </Card>
            </section>

            {/* 6. Carrusel horizontal de Cuentas Bancarias */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-bold tracking-tight">Tus cuentas</h2>
                <Link
                  to="/accounts"
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Gestionar</span>
                  <Icon name="chevron_right" size={16} />
                </Link>
              </div>

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {data.accounts.map((account, index) => {
                  const bankInfo = account.bank ?? (account.bankCode ? bankMap.get(account.bankCode) : undefined);
                  const isShared = account.participants.length > 1 || account.type === 'CONJUNTA';

                  return (
                    <motion.div
                      key={account.id}
                      className="shrink-0 snap-start"
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.4, delay: 0.24 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Link
                        to="/accounts"
                        className="flex w-46 flex-col justify-between gap-4 rounded-[20px] bg-surface-container p-4 shadow-card ring-1 ring-white/40 transition-colors hover:bg-surface-container-high dark:ring-white/5 sm:w-52"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <BankLogo
                            bankCode={account.bankCode}
                            brandColor={bankInfo?.brandColor}
                            bankName={bankInfo?.name ?? account.name}
                            size="sm"
                          />
                          {isShared && (
                            <Chip variant="primary" className="px-2 text-[10px]">
                              <Icon name="group" size={13} />
                              <span>Conjunta</span>
                            </Chip>
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-text-muted">
                            {account.name}
                          </p>
                          <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-text-primary">
                            {formatCurrency(account.balance, hideBalances)}
                          </p>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}

                {/* Tarjeta final + Añadir cuenta */}
                <Link
                  to="/accounts?action=new"
                  className="flex w-40 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-[20px] border border-dashed border-surface-container-highest bg-surface-container-high/50 p-4 text-center text-text-primary transition-colors hover:bg-surface-container-high"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="add" size={22} />
                  </span>
                  <span className="text-xs font-semibold">Añadir cuenta</span>
                </Link>
              </div>
            </section>

            {/* 7. Últimos movimientos (máx. 5) */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-bold tracking-tight">Últimos movimientos</h2>
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Ver todos</span>
                  <Icon name="chevron_right" size={16} />
                </Link>
              </div>

              <Card animada retardo={0.3} padding="sm" className="sm:p-4">
                {data.recentTransactions.length === 0 ? (
                  <div className="flex flex-col items-center gap-2.5 py-8 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-high text-text-muted">
                      <Icon name="receipt_long" size={24} />
                    </span>
                    <p className="text-sm font-semibold">Todavía no hay movimientos</p>
                    <p className="max-w-xs text-xs text-text-muted">
                      Pulsa el botón <strong className="text-text-primary">+</strong> para registrar tu primer gasto, ingreso o escanear un ticket.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {data.recentTransactions.slice(0, 5).map((tx) => (
                      <TransactionRow
                        key={tx.id}
                        tx={tx}
                        bankMap={bankMap}
                        hideBalances={hideBalances}
                      />
                    ))}
                  </div>
                )}
              </Card>
            </section>
          </>
        )}
      </div>

      {/* Diálogo Material 3 de protección del botón Atrás */}
      <BackExitDialog
        open={backGuard.isDialogOpen}
        isLoggingOut={backGuard.isLoggingOut}
        onStay={backGuard.stay}
        onLeaveWithoutLogout={backGuard.leaveWithoutLogout}
        onLogout={backGuard.logoutAndLeave}
      />
    </>
  );
}
