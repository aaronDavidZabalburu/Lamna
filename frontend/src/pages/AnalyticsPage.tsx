import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import NumberFlow from '@number-flow/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  accountsApi,
  analyticsApi,
  categoriesApi,
  type AnalyticsPeriod,
  type CategoryBreakdownItem,
  type CategoryItemResponse,
} from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { Icon } from '@/components/ui/Icon';
import { CabeceraPagina, HojaPagina, Pagina } from '@/components/layout/Pagina';
import { BudgetsCard } from '@/components/budgets/BudgetsCard';
import { MonthlySummaryCard } from '@/components/summary/MonthlySummaryCard';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, getCategoryIcon } from '@/utils/formatters';

const PERIODS: { value: AnalyticsPeriod; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
];

const FALLBACK_COLORS = [
  '#6D28D9',
  '#A78BFA',
  '#38BDF8',
  '#818CF8',
  '#F59E0B',
  '#EC4899',
  '#14B8A6',
  '#94A3B8',
];

const MONTH_YEAR_FMT = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const SHORT_DAY_FMT = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftReferenceDate(base: Date, period: AnalyticsPeriod, delta: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (period === 'week') {
    next.setDate(next.getDate() + delta * 7);
  } else if (period === 'month') {
    next.setMonth(next.getMonth() + delta);
  } else {
    next.setFullYear(next.getFullYear() + delta);
  }
  return next;
}

function formatPeriodHeading(
  period: AnalyticsPeriod,
  refDate: Date,
  startIso?: string,
  endIso?: string,
): string {
  if (period === 'year') {
    return String(refDate.getFullYear());
  }
  if (period === 'month') {
    const raw = MONTH_YEAR_FMT.format(refDate);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }
  if (startIso && endIso) {
    const [sy, sm, sd] = startIso.split('-').map(Number);
    const [ey, em, ed] = endIso.split('-').map(Number);
    return `${SHORT_DAY_FMT.format(new Date(sy, sm - 1, sd))} – ${SHORT_DAY_FMT.format(new Date(ey, em - 1, ed))}`;
  }
  return SHORT_DAY_FMT.format(refDate);
}

interface BarTooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  name?: string;
  color?: string;
}

interface CustomBarTooltipProps {
  active?: boolean;
  label?: string;
  payload?: BarTooltipPayloadEntry[];
  hideBalances: boolean;
}

function EvolutionTooltip({ active, label, payload, hideBalances }: CustomBarTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  return (
    <div className="rounded-[18px] bg-surface-container-highest px-3.5 py-2.5 text-xs text-text-primary">
      <p className="mb-1.5 font-bold">{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-text-muted">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-bold tabular-nums">
              {formatCurrency(Number(entry.value ?? 0), hideBalances)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const { hideBalances } = usePrivacy();

  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [referenceDate, setReferenceDate] = useState<Date>(() => new Date());
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [breakdownMode, setBreakdownMode] = useState<'expenses' | 'income'>('expenses');

  const dateIso = useMemo(() => toIsoDate(referenceDate), [referenceDate]);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: ({ signal }) => accountsApi.list(signal),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
    staleTime: 10 * 60 * 1000,
  });

  const analyticsQuery = useQuery({
    queryKey: ['analytics', period, dateIso, selectedAccountId],
    queryFn: ({ signal }) =>
      analyticsApi.get(
        {
          period,
          date: dateIso,
          accountId: selectedAccountId || undefined,
        },
        signal,
      ),
  });

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryItemResponse>();
    for (const cat of categoriesQuery.data?.categories ?? []) {
      map.set(cat.key, cat);
    }
    return map;
  }, [categoriesQuery.data]);

  const data = analyticsQuery.data;
  const accounts = accountsQuery.data ?? [];

  const activeBreakdown: CategoryBreakdownItem[] = useMemo(() => {
    if (!data) {
      return [];
    }
    return breakdownMode === 'expenses' ? data.expensesByCategory : data.incomeByCategory;
  }, [data, breakdownMode]);

  const activeBreakdownTotal = useMemo(() => {
    if (!data) {
      return 0;
    }
    return breakdownMode === 'expenses' ? data.totalExpenses : data.totalIncome;
  }, [data, breakdownMode]);

  const hasAnyMovement = Boolean(data && (data.totalIncome > 0 || data.totalExpenses > 0));
  const heading = formatPeriodHeading(period, referenceDate, data?.startDate, data?.endDate);

  const getCategoryColor = (catKey: string, idx: number): string => {
    return categoryMap.get(catKey)?.colorHex ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
  };

  return (
    <Pagina>
      <CabeceraPagina
        titulo="Análisis"
        subtitulo="Evolución financiera y distribución por categorías"
        acciones={
        <div
          role="tablist"
          aria-label="Período de análisis"
          className="inline-flex items-center gap-1 rounded-full bg-surface-container p-1"
        >
          {PERIODS.map((p) => {
            const active = period === p.value;
            return (
              <button
                key={p.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPeriod(p.value);
                  setReferenceDate(new Date());
                }}
                className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        }
      />
      <HojaPagina>
      <MonthlySummaryCard />
      <BudgetsCard />
      {/* Navegador de fecha + filtro de cuentas */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between rounded-full bg-surface-container px-2 py-1.5">
          <button
            type="button"
            onClick={() => setReferenceDate((d) => shiftReferenceDate(d, period, -1))}
            aria-label="Período anterior"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-container-high hover:text-text-primary"
          >
            <Icon name="chevron_left" size={22} />
          </button>

          <button
            type="button"
            onClick={() => setReferenceDate(new Date())}
            title="Volver al período actual"
            className="cursor-pointer rounded-full px-4 py-1 text-sm font-bold text-text-primary transition-colors hover:bg-surface-container-high"
          >
            {heading}
          </button>

          <button
            type="button"
            onClick={() => setReferenceDate((d) => shiftReferenceDate(d, period, 1))}
            aria-label="Período siguiente"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-container-high hover:text-text-primary"
          >
            <Icon name="chevron_right" size={22} />
          </button>
        </div>

        {accounts.length > 0 && (
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setSelectedAccountId('')}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                selectedAccountId === ''
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container text-text-muted hover:bg-surface-container-high hover:text-text-primary'
              }`}
            >
              <Icon name="account_balance_wallet" size={16} />
              <span>Todas las cuentas</span>
            </button>

            {accounts.map((acc) => {
              const selected = selectedAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedAccountId(selected ? '' : acc.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3.5 pl-2 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-surface-container text-text-primary hover:bg-surface-container-high'
                  }`}
                >
                  <BankLogo
                    bankCode={acc.bankCode}
                    brandColor={acc.bank?.brandColor}
                    bankName={acc.bank?.name ?? acc.name}
                    size="xs"
                    className="h-6 w-6 rounded-full p-0.5"
                  />
                  <span className="max-w-28 truncate">{acc.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Skeleton de carga */}
      {analyticsQuery.isPending && (
        <div className="flex flex-col gap-4 animate-pulse">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-24 rounded-[20px] bg-surface-container-high" />
            ))}
          </div>
          <div className="h-64 rounded-[24px] bg-surface-container-high" />
          <div className="h-64 rounded-[24px] bg-surface-container-high" />
        </div>
      )}

      {/* Error */}
      {analyticsQuery.isError && (
        <div className="flex flex-col items-start gap-3 rounded-[24px] bg-surface-container p-6">
          <p className="text-sm font-semibold text-danger">
            No se pudo cargar la analítica de este período.
          </p>
          <button
            type="button"
            onClick={() => analyticsQuery.refetch()}
            className="cursor-pointer rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
          >
            Reintentar
          </button>
        </div>
      )}

      {data && (
        <>
          {/* 4 Tarjetas KPI */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5 rounded-[20px] bg-surface-container p-4 sm:p-5">
              <span className="text-xs font-medium text-text-muted">Gasto total</span>
              <div className="truncate text-lg font-bold tabular-nums text-danger sm:text-xl">
                {hideBalances ? (
                  '•••• €'
                ) : (
                  <NumberFlow
                    value={data.totalExpenses}
                    locales="es-ES"
                    format={{ style: 'currency', currency: 'EUR' }}
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-[20px] bg-surface-container p-4 sm:p-5">
              <span className="text-xs font-medium text-text-muted">Ingreso total</span>
              <div className="truncate text-lg font-bold tabular-nums text-primary sm:text-xl">
                {hideBalances ? (
                  '•••• €'
                ) : (
                  <NumberFlow
                    value={data.totalIncome}
                    locales="es-ES"
                    format={{ style: 'currency', currency: 'EUR' }}
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-[20px] bg-surface-container p-4 sm:p-5">
              <span className="text-xs font-medium text-text-muted">Balance neto</span>
              <div className="truncate text-lg font-bold tabular-nums text-text-primary sm:text-xl">
                {hideBalances ? (
                  '•••• €'
                ) : (
                  <NumberFlow
                    value={data.netBalance}
                    locales="es-ES"
                    format={{ style: 'currency', currency: 'EUR' }}
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-[20px] bg-primary-container p-4 text-on-primary-container sm:p-5">
              <span className="text-xs font-semibold opacity-85">Tasa de ahorro</span>
              <div className="truncate text-lg font-bold tabular-nums sm:text-xl">
                {hideBalances ? (
                  '•• %'
                ) : data.savingsRate === null ? (
                  '—'
                ) : (
                  <>
                    <NumberFlow
                      value={data.savingsRate}
                      locales="es-ES"
                      format={{ maximumFractionDigits: 1 }}
                    />
                    %
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Estado vacío si no hay movimientos en el período */}
          {!hasAnyMovement ? (
            <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-high text-text-muted">
                <Icon name="bar_chart" size={28} />
              </span>
              <p className="text-base font-bold">Sin movimientos en este período</p>
              <p className="max-w-xs text-xs text-text-muted">
                No se registraron ingresos ni gastos en <strong className="text-text-primary">{heading}</strong>.
                Cambia de fecha o añade un movimiento con el botón +.
              </p>
            </div>
          ) : (
            <>
              {/* Gráfico de evolución (BarChart) */}
              <div className="flex flex-col gap-4 rounded-[24px] bg-surface-container p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold tracking-tight">Evolución temporal</h2>
                    <p className="text-xs text-text-muted">Comparativa de ingresos y gastos</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-medium text-text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                      Ingresos
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-danger opacity-80" />
                      Gastos
                    </span>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.timeline}
                      margin={{ top: 8, right: 4, left: -16, bottom: 0 }}
                      barGap={4}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--surface-container-highest)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        tickFormatter={(v: number) => (hideBalances ? '••' : `${v}€`)}
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--surface-container-high)', radius: 8 }}
                        content={<EvolutionTooltip hideBalances={hideBalances} />}
                      />
                      <Bar
                        dataKey="income"
                        name="Ingresos"
                        fill="var(--primary)"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        dataKey="expenses"
                        name="Gastos"
                        fill="var(--danger)"
                        fillOpacity={0.82}
                        radius={[8, 8, 0, 0]}
                        maxBarSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Desglose por Categoría (Donut + lista ordenada) */}
              <div className="flex flex-col gap-5 rounded-[24px] bg-surface-container p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold tracking-tight">Desglose por categoría</h2>
                    <p className="text-xs text-text-muted">
                      Distribución porcentual del período seleccionado
                    </p>
                  </div>

                  <div className="inline-flex rounded-full bg-surface-container-high p-1">
                    {(
                      [
                        { id: 'expenses', label: 'Gastos' },
                        { id: 'income', label: 'Ingresos' },
                      ] as const
                    ).map((tab) => {
                      const active = breakdownMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setBreakdownMode(tab.id)}
                          className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'text-text-muted hover:text-text-primary'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeBreakdown.length === 0 ? (
                  <p className="rounded-[20px] bg-surface-container-high px-4 py-8 text-center text-xs text-text-muted">
                    No hay {breakdownMode === 'expenses' ? 'gastos' : 'ingresos'} registrados en este período.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                    {/* Donut chart con total centrado */}
                    <div className="relative mx-auto h-56 w-56 md:col-span-5">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={activeBreakdown}
                            dataKey="total"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            innerRadius="64%"
                            outerRadius="92%"
                            paddingAngle={3}
                            cornerRadius={8}
                            stroke="none"
                          >
                            {activeBreakdown.map((item, idx) => (
                              <Cell
                                key={item.category}
                                fill={getCategoryColor(item.category, idx)}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: unknown) =>
                              formatCurrency(Number(val ?? 0), hideBalances)
                            }
                            contentStyle={{
                              backgroundColor: 'var(--surface-container-highest)',
                              border: 'none',
                              borderRadius: '16px',
                              color: 'var(--text-primary)',
                              fontSize: '12px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-[11px] font-medium text-text-muted">
                          {breakdownMode === 'expenses' ? 'Total gastos' : 'Total ingresos'}
                        </span>
                        <span className="mt-0.5 text-base font-bold tabular-nums text-text-primary">
                          {formatCurrency(activeBreakdownTotal, hideBalances)}
                        </span>
                      </div>
                    </div>

                    {/* Lista ordenada con barra horizontal tonal */}
                    <div className="flex flex-col gap-3 md:col-span-7">
                      {activeBreakdown.map((item, idx) => {
                        const catMeta = categoryMap.get(item.category);
                        const color = getCategoryColor(item.category, idx);
                        const barWidth = Math.min(100, Math.max(4, item.percentage));

                        return (
                          <div
                            key={item.category}
                            className="flex flex-col gap-2 rounded-[18px] bg-surface-container-high px-4 py-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  style={{ color }}
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container"
                                >
                                  <Icon
                                    name={catMeta?.icon ?? getCategoryIcon(item.category)}
                                    filled
                                    size={17}
                                  />
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-text-primary">
                                    {catMeta?.name ?? item.category}
                                  </p>
                                  <p className="text-[11px] text-text-muted">
                                    {item.count} {item.count === 1 ? 'movimiento' : 'movimientos'} ·{' '}
                                    <span className="tabular-nums">
                                      {item.percentage.toFixed(1).replace('.', ',')}%
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <span className="shrink-0 text-sm font-bold tabular-nums text-text-primary">
                                {formatCurrency(item.total, hideBalances)}
                              </span>
                            </div>

                            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${barWidth}%`, backgroundColor: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
      </HojaPagina>
    </Pagina>
  );
}
