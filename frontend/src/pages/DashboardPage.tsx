import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { banksApi, dashboardApi, type AccountResponse, type BankInfo, type DashboardResponse, type TransactionResponse } from '@/api';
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
import { GoalsCard } from '@/components/goals/GoalsCard';
import { AlertsCard } from '@/components/alerts/AlertsCard';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import { useBackExitGuard } from '@/hooks/useBackExitGuard';
import {
  formatCurrency,
  formatCurrencyParts,
  formatRelativeDate,
  formatSignedCurrency,
  formatVariationPercent,
  getCategoryIcon,
  getTimeGreeting,
} from '@/utils/formatters';

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5 animate-pulse" aria-busy="true" aria-label="Cargando panel financiero">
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
 * Tarjetas de tus cuentas asomando en abanico por el borde derecho de la
 * cabecera oscura, con el color de marca de cada banco.
 */
function AbanicoCuentas({
  accounts,
  bankMap,
}: {
  accounts: AccountResponse[];
  bankMap: Map<string, BankInfo>;
}) {
  const coloresReserva = ['#B4F034', '#2DD4BF', '#38BDF8'];
  const visibles = accounts.slice(0, 3);

  if (visibles.length === 0) {
    return null;
  }

  return (
    <Link
      to="/accounts"
      aria-label="Ver tus cuentas"
      className="pointer-events-auto absolute -right-10 top-24 hidden h-36 w-36 sm:block"
    >
      {visibles.map((account, index) => {
        const bankInfo = account.bank ?? (account.bankCode ? bankMap.get(account.bankCode) : undefined);
        const color = bankInfo?.brandColor ?? coloresReserva[index % coloresReserva.length];
        return (
          <motion.span
            key={account.id}
            initial={{ opacity: 0, x: 30, rotate: 0 }}
            animate={{ opacity: 1, x: 0, rotate: (index - 1) * 9 }}
            transition={{ duration: 0.55, delay: 0.15 + index * 0.09, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-0 flex h-24 w-36 flex-col justify-between rounded-[18px] p-3 shadow-card-elevated"
            style={{
              background: `linear-gradient(135deg, ${color} 0%, ${color}B3 100%)`,
              transformOrigin: 'bottom right',
              zIndex: index,
            }}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/85">
              {bankInfo?.name ?? account.name}
            </span>
            <span className="text-xs font-semibold text-white/90">•• {account.name.slice(-4)}</span>
          </motion.span>
        );
      })}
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
 * Acciones rápidas circulares: gasto, ingreso, transferencia y ticket.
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
  const { openQuickAction } = useQuickAction();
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
  const balancePartes = data ? formatCurrencyParts(data.totalBalance) : null;
  const categoriasRecientes = useMemo(() => {
    const vistas = new Set<string>();
    const iconos: string[] = [];
    for (const tx of data?.recentTransactions ?? []) {
      if (!vistas.has(tx.category)) {
        vistas.add(tx.category);
        iconos.push(getCategoryIcon(tx.category));
      }
      if (iconos.length >= 4) break;
    }
    return iconos;
  }, [data]);

  return (
    <>
      <div className="-mx-4 -mt-4 sm:-mx-6 md:-mt-8">
        {/* 1. Cabecera oscura a sangre: saludo, balance protagonista y acciones */}
        <section className="hero-card relative overflow-hidden px-4 pb-14 pt-6 sm:px-6 md:pt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-black/30 blur-3xl"
          />
          {data && <AbanicoCuentas accounts={data.accounts} bankMap={bankMap} />}

          <div className="relative mx-auto w-full max-w-5xl">
            <header className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Link
                  to="/profile"
                  aria-label="Ir a mi perfil"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/15 text-sm font-bold text-white ring-2 ring-white/25 backdrop-blur-sm transition-transform active:scale-95"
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
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                    {greeting}
                  </h1>
                  <p className="text-xs font-medium text-white/70">
                    Resumen de tus finanzas al instante
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
                aria-label={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Icon name={resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'} size={20} />
              </button>
            </header>

            <div className="mt-8 flex items-center gap-2">
              <span className="text-sm font-medium text-white/70">Balance total</span>
              <button
                type="button"
                onClick={toggleHideBalances}
                aria-label={hideBalances ? 'Mostrar importes' : 'Ocultar importes'}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Icon name={hideBalances ? 'visibility_off' : 'visibility'} size={16} />
              </button>
              {variation !== null && (
                <Chip variant="glass" className="px-3 py-1 text-xs text-white">
                  <Icon name={variationIcon} size={15} />
                  <span>{formatVariationPercent(variation)} vs. mes ant.</span>
                </Chip>
              )}
            </div>

            <div className="mt-1 flex items-baseline gap-1 text-white">
              {hideBalances || !balancePartes ? (
                <span className="text-5xl font-extrabold tracking-tight sm:text-6xl">•••• €</span>
              ) : (
                <>
                  <span className="text-5xl font-extrabold leading-none tracking-tight tabular-nums sm:text-6xl">
                    {balancePartes.entero}
                  </span>
                  <span className="text-2xl font-bold tabular-nums text-white/55 sm:text-3xl">
                    {balancePartes.decimales} €
                  </span>
                </>
              )}
            </div>

            {data && (
              <p className="mt-2 text-xs font-medium text-white/70">
                {data.accounts.length === 1
                  ? '1 cuenta activa'
                  : `${data.accounts.length} cuentas activas`}
                {' · Neto del mes: '}
                <strong className="font-semibold text-white">
                  {formatCurrency(data.monthlyNet, hideBalances)}
                </strong>
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => openQuickAction('GASTO')}
                className="inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-6 text-sm font-bold text-[#241047] shadow-card-elevated"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#241047] text-accent">
                  <Icon name="arrow_upward" size={18} />
                </span>
                Nuevo gasto
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => openQuickAction('INGRESO')}
                className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-white/14 px-6 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <Icon name="arrow_downward" size={18} />
                Ingreso
              </motion.button>
            </div>

            {data && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="relative mt-7 flex items-center justify-between gap-3 rounded-[22px] bg-white/10 px-5 py-4 backdrop-blur-md ring-1 ring-white/15"
              >
                <div>
                  <p className="text-xs font-medium text-white/70">Gastos del mes</p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums text-white">
                    {formatCurrency(data.monthlyExpenses, hideBalances)}
                  </p>
                </div>
                {categoriasRecientes.length > 0 && (
                  <div className="flex -space-x-2.5" aria-hidden="true">
                    {categoriasRecientes.map((icono, index) => (
                      <motion.span
                        key={`${icono}-${index}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.35 + index * 0.08 }}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-primary ring-2 ring-white/25"
                      >
                        <Icon name={icono} filled size={19} />
                      </motion.span>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </section>

        {/* 2. Hoja inferior con el resto del panel */}
        <div className="relative z-10 -mt-8 rounded-t-[32px] bg-surface px-4 pb-2 pt-3 sm:px-6">
          <div
            aria-hidden="true"
            className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-surface-container-highest"
          />
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6">
            <InstallPwaBanner />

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
                <AccionesRapidas />

                <AlertsCard />
                <ComoVoyCard data={data} hideBalances={hideBalances} />

                <GoalsCard />

                {/* Resumen rápido del mes */}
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

                {/* Carrusel horizontal de cuentas */}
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

                {/* Últimos movimientos */}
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
        </div>
      </div>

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
