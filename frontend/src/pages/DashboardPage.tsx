import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { banksApi, dashboardApi, type BankInfo, type TransactionResponse } from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { BackExitDialog } from '@/components/layout/BackExitDialog';
import { InstallPwaBanner } from '@/components/pwa/InstallPwaBanner';
import { Icon } from '@/components/ui/Icon';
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
      className="flex items-center justify-between gap-3 rounded-[18px] px-2 py-2.5 transition-colors hover:bg-surface-container-high"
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
            <button
              type="button"
              onClick={() => setMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-surface-container text-text-muted transition-colors hover:bg-surface-container-high hover:text-text-primary"
            >
              <Icon name={resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'} size={20} />
            </button>

            <Link
              to="/profile"
              aria-label="Ir a mi perfil"
              className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary-container text-sm font-bold text-on-primary-container transition-transform active:scale-95"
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
          <div className="flex flex-col items-start gap-3 rounded-[24px] bg-surface-container p-6">
            <div className="flex items-center gap-2.5 text-danger">
              <Icon name="error" filled size={22} />
              <h2 className="text-base font-bold">No pudimos cargar tu resumen</h2>
            </div>
            <p className="text-sm text-text-muted">
              Comprueba tu conexión e inténtalo de nuevo. Tus datos permanecen seguros.
            </p>
            <button
              type="button"
              onClick={() => dashboardQuery.refetch()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary"
            >
              <Icon name="refresh" size={18} />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {data && (
          <>
            {/* 3. Tarjeta Hero de Balance Total */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28 }}
              className="hero-balance-card flex flex-col gap-4 rounded-[24px] p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium opacity-85">Balance total</span>
                  <button
                    type="button"
                    onClick={toggleHideBalances}
                    aria-label={hideBalances ? 'Mostrar importes' : 'Ocultar importes'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-current/10 transition-colors hover:bg-current/15"
                  >
                    <Icon name={hideBalances ? 'visibility_off' : 'visibility'} size={18} />
                  </button>
                </div>

                {variation !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-current/12 px-3 py-1 text-xs font-semibold tabular-nums">
                    <Icon name={variationIcon} size={15} />
                    <span>{formatVariationPercent(variation)} vs. mes ant.</span>
                  </span>
                )}
              </div>

              <div className="text-4xl font-bold tracking-tight tabular-nums sm:text-[2.75rem]">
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

              <div className="flex flex-wrap items-center gap-2 text-xs opacity-85">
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
            </motion.section>

            {/* 4. Resumen rápido del mes (2 tarjetas tonales lado a lado) */}
            <section className="grid grid-cols-2 gap-3.5 sm:gap-4">
              <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="arrow_downward" size={18} />
                  </span>
                  {data.incomeVariationPercent !== null && (
                    <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                      {formatVariationPercent(data.incomeVariationPercent)}
                    </span>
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
              </div>

              <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-danger-container text-on-danger-container">
                    <Icon name="arrow_upward" size={18} />
                  </span>
                  {data.expensesVariationPercent !== null && (
                    <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-danger">
                      {formatVariationPercent(data.expensesVariationPercent)}
                    </span>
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
              </div>
            </section>

            {/* 5. Carrusel horizontal de Cuentas Bancarias */}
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

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {data.accounts.map((account) => {
                  const bankInfo = account.bank ?? (account.bankCode ? bankMap.get(account.bankCode) : undefined);
                  const isShared = account.participants.length > 1 || account.type === 'CONJUNTA';

                  return (
                    <Link
                      key={account.id}
                      to="/accounts"
                      className="flex w-46 shrink-0 snap-start flex-col justify-between gap-4 rounded-[20px] bg-surface-container p-4 transition-colors hover:bg-surface-container-high sm:w-52"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <BankLogo
                          bankCode={account.bankCode}
                          brandColor={bankInfo?.brandColor}
                          bankName={bankInfo?.name ?? account.name}
                          size="sm"
                        />
                        {isShared && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary-container px-2 py-0.5 text-[10px] font-semibold text-on-primary-container">
                            <Icon name="group" size={13} />
                            <span>Conjunta</span>
                          </span>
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
                  );
                })}

                {/* Tarjeta final + Añadir cuenta */}
                <Link
                  to="/accounts?action=new"
                  className="flex w-40 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-[20px] bg-surface-container-high p-4 text-center text-text-primary transition-colors hover:bg-surface-container-highest"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name="add" size={22} />
                  </span>
                  <span className="text-xs font-semibold">Añadir cuenta</span>
                </Link>
              </div>
            </section>

            {/* 6. Últimos movimientos (máx. 5) */}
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

              <div className="rounded-[24px] bg-surface-container p-3 sm:p-4">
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
              </div>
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
