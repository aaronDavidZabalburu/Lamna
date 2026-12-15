import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { analyticsApi, categoriesApi } from '@/api';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency } from '@/utils/formatters';

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthLabel(date: Date): string {
  return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
}

/**
 * Resumen mensual (v3, Bloque 5): cómo va el mes frente al anterior,
 * con top de categorías y botón para copiar/compartir el resumen.
 */
export function MonthlySummaryCard() {
  const { hideBalances } = usePrivacy();
  const today = new Date();
  const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);

  const currentQuery = useQuery({
    queryKey: ['analytics', 'summary-current'],
    queryFn: ({ signal }) =>
      analyticsApi.get({ period: 'month', date: isoDate(today) }, signal),
  });
  const previousQuery = useQuery({
    queryKey: ['analytics', 'summary-previous'],
    queryFn: ({ signal }) =>
      analyticsApi.get({ period: 'month', date: isoDate(prevMonth) }, signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
  });

  const current = currentQuery.data;
  const previous = previousQuery.data;
  if (!current) return null;

  const categoryName = (key: string) =>
    categoriesQuery.data?.categories.find((c) => c.key === key)?.name ?? key;
  const topCategories = [...current.expensesByCategory]
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);
  const expenseDelta =
    previous && previous.totalExpenses >= 50
      ? ((current.totalExpenses - previous.totalExpenses) / previous.totalExpenses) * 100
      : null;

  const summaryText = [
    `🦈 Resumen de ${monthLabel(today)} en Lamna`,
    `Ingresos: ${formatCurrency(current.totalIncome, false)}`,
    `Gastos: ${formatCurrency(current.totalExpenses, false)}`,
    `Neto: ${formatCurrency(current.netBalance, false)}`,
    current.savingsRate !== null
      ? `Tasa de ahorro: ${Math.round(current.savingsRate)}%`
      : null,
    expenseDelta !== null
      ? `Gasto frente al mes pasado: ${expenseDelta >= 0 ? '+' : ''}${Math.round(expenseDelta)}%`
      : null,
    topCategories.length > 0
      ? `Top gastos: ${topCategories
          .map((c) => `${categoryName(c.category)} ${formatCurrency(c.total, false)}`)
          .join(' · ')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const shareSummary = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Resumen mensual · Lamna', text: summaryText });
      } else {
        await navigator.clipboard.writeText(summaryText);
        toast.success('Resumen copiado');
      }
    } catch {
      // El usuario canceló el compartir: sin ruido
    }
  };

  return (
    <Card variant="hero" className="flex flex-col gap-4 text-white">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight capitalize">
            Resumen de {monthLabel(today)}
          </h2>
          <p className="text-xs text-white/70">Frente a {monthLabel(prevMonth)}</p>
        </div>
        <button
          type="button"
          onClick={shareSummary}
          aria-label="Compartir resumen mensual"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <Icon name="share" size={19} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-white/10 p-3">
          <span className="block text-[11px] font-semibold tracking-wide text-white/70 uppercase">
            Ingresos
          </span>
          <span className="mt-0.5 block text-sm font-bold tabular-nums">
            {formatCurrency(current.totalIncome, hideBalances)}
          </span>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <span className="block text-[11px] font-semibold tracking-wide text-white/70 uppercase">
            Gastos
          </span>
          <span className="mt-0.5 block text-sm font-bold tabular-nums">
            {formatCurrency(current.totalExpenses, hideBalances)}
          </span>
          {expenseDelta !== null && (
            <span className="block text-[11px] font-semibold tabular-nums text-white/70">
              {expenseDelta >= 0 ? '▲' : '▼'} {Math.abs(Math.round(expenseDelta))}% vs mes pasado
            </span>
          )}
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <span className="block text-[11px] font-semibold tracking-wide text-white/70 uppercase">
            Neto
          </span>
          <span className="mt-0.5 block text-sm font-bold tabular-nums">
            {formatCurrency(current.netBalance, hideBalances)}
          </span>
          {current.savingsRate !== null && (
            <span className="block text-[11px] font-semibold tabular-nums text-white/70">
              Ahorro {Math.round(current.savingsRate)}%
            </span>
          )}
        </div>
      </div>

      {topCategories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {topCategories.map((cat, index) => (
            <span
              key={cat.category}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-semibold"
            >
              <span className="text-white/60">#{index + 1}</span>
              {categoryName(cat.category)}
              <span className="tabular-nums text-white/80">
                {formatCurrency(cat.total, hideBalances)}
              </span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
