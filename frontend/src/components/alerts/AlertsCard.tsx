import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  analyticsApi,
  budgetsApi,
  categoriesApi,
  goalsApi,
  recurringApi,
  transactionsApi,
} from '@/api';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency } from '@/utils/formatters';

interface Alert {
  id: string;
  icon: string;
  tone: 'danger' | 'ambar' | 'primary';
  text: string;
}

const DISMISSED_KEY = 'lamna:dismissedAlerts';

function dismissedToday(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date: string; ids: string[] };
    return parsed.date === new Date().toISOString().slice(0, 10)
      ? new Set(parsed.ids)
      : new Set();
  } catch {
    return new Set();
  }
}

/**
 * Avisos proactivos (v3.x): Lamna avisa sola de presupuestos al límite,
 * recurrentes próximos, gasto inusual, ritmo de gasto y metas cercanas.
 * Reglas locales sobre datos que ya tiene, sin coste de IA.
 */
export function AlertsCard() {
  const { hideBalances } = usePrivacy();
  const [dismissed, setDismissed] = useState<Set<string>>(() => dismissedToday());

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: ({ signal }) => budgetsApi.list(signal),
  });
  const recurringQuery = useQuery({
    queryKey: ['recurring'],
    queryFn: ({ signal }) => recurringApi.list(signal),
  });
  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: ({ signal }) => goalsApi.list(signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
  });
  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'alerts-month'],
    queryFn: ({ signal }) =>
      analyticsApi.get(
        { period: 'month', date: new Date().toISOString().slice(0, 10) },
        signal,
      ),
  });
  const recentQuery = useQuery({
    queryKey: ['transactions', 'alerts-recent'],
    queryFn: ({ signal }) => transactionsApi.list({ page: 0, size: 60 }, signal),
  });

  const alerts = useMemo<Alert[]>(() => {
    const list: Alert[] = [];
    const categoryName = (key: string) =>
      categoriesQuery.data?.categories.find((c) => c.key === key)?.name ?? key;
    const money = (value: number) => formatCurrency(value, hideBalances);

    for (const budget of budgetsQuery.data ?? []) {
      if (budget.percentUsed >= 100) {
        list.push({
          id: `budget-over-${budget.category}`,
          icon: 'warning',
          tone: 'danger',
          text: `Presupuesto de ${categoryName(budget.category)} superado: ${money(budget.spentThisMonth)} de ${money(budget.monthlyLimit)}.`,
        });
      } else if (budget.percentUsed >= 80) {
        list.push({
          id: `budget-near-${budget.category}`,
          icon: 'speed',
          tone: 'ambar',
          text: `${categoryName(budget.category)} va al ${Math.round(budget.percentUsed)}% de su presupuesto, te quedan ${money(budget.monthlyLimit - budget.spentThisMonth)}.`,
        });
      }
    }

    const inThreeDays = new Date();
    inThreeDays.setDate(inThreeDays.getDate() + 3);
    for (const item of recurringQuery.data ?? []) {
      if (!item.active || !item.nextExecution) continue;
      const next = new Date(item.nextExecution);
      if (next <= inThreeDays) {
        list.push({
          id: `recurring-${item.id}-${item.nextExecution}`,
          icon: 'event_repeat',
          tone: 'primary',
          text: `${item.concept} (${money(item.amount)}) se cobra el ${next.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}.`,
        });
      }
    }

    const analytics = analyticsQuery.data;
    if (analytics && analytics.totalIncome >= 50) {
      const spentPercent = (analytics.totalExpenses / analytics.totalIncome) * 100;
      const now = new Date();
      const monthPercent =
        (now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) * 100;
      if (spentPercent > 100) {
        list.push({
          id: 'pace-over',
          icon: 'trending_up',
          tone: 'danger',
          text: `Ya has gastado el ${Math.round(spentPercent)}% de tus ingresos del mes.`,
        });
      } else if (spentPercent > monthPercent + 25) {
        list.push({
          id: 'pace-fast',
          icon: 'trending_up',
          tone: 'ambar',
          text: `Ritmo alto: ${Math.round(spentPercent)}% de ingresos gastados con el ${Math.round(monthPercent)}% del mes transcurrido.`,
        });
      }
    }

    const expenses = (recentQuery.data?.content ?? []).filter((t) => t.type === 'GASTO');
    if (expenses.length >= 8) {
      const average = expenses.reduce((sum, t) => sum + t.amount, 0) / expenses.length;
      const today = new Date().toISOString().slice(0, 10);
      const unusual = expenses.find(
        (t) => t.date.slice(0, 10) === today && t.amount > average * 3 && t.amount >= 50,
      );
      if (unusual) {
        list.push({
          id: `unusual-${unusual.id}`,
          icon: 'receipt_long',
          tone: 'ambar',
          text: `Gasto inusual hoy: ${unusual.concept} por ${money(unusual.amount)}, más del triple de tu gasto medio.`,
        });
      }
    }

    for (const goal of goalsQuery.data ?? []) {
      if (goal.percentSaved >= 80 && goal.percentSaved < 100) {
        list.push({
          id: `goal-near-${goal.id}`,
          icon: 'flag',
          tone: 'primary',
          text: `Meta «${goal.name}» al ${Math.round(goal.percentSaved)}%: te faltan ${money(goal.targetAmount - goal.savedAmount)}.`,
        });
      }
    }

    return list.filter((alert) => !dismissed.has(alert.id)).slice(0, 4);
  }, [
    budgetsQuery.data,
    recurringQuery.data,
    goalsQuery.data,
    categoriesQuery.data,
    analyticsQuery.data,
    recentQuery.data,
    dismissed,
    hideBalances,
  ]);

  if (alerts.length === 0) return null;

  const dismiss = (id: string) => {
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    localStorage.setItem(
      DISMISSED_KEY,
      JSON.stringify({ date: new Date().toISOString().slice(0, 10), ids: [...next] }),
    );
  };

  const toneClasses: Record<Alert['tone'], string> = {
    danger: 'bg-danger-container text-on-danger-container',
    ambar: 'bg-surface-container-high text-text-primary',
    primary: 'bg-primary-container text-on-primary-container',
  };

  return (
    <Card variant="tonal" className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Icon name="notifications_active" filled size={18} />
        </span>
        <h2 className="text-base font-bold tracking-tight">Avisos de Lamna</h2>
      </div>
      <div className="flex flex-col gap-2">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={`flex items-start gap-3 rounded-[18px] px-3.5 py-3 ${toneClasses[alert.tone]}`}
          >
            <Icon name={alert.icon} size={19} className="mt-0.5 shrink-0" />
            <p className="flex-1 text-sm leading-snug font-medium">{alert.text}</p>
            <button
              type="button"
              aria-label="Descartar aviso"
              onClick={() => dismiss(alert.id)}
              className="shrink-0 cursor-pointer opacity-60 transition-opacity hover:opacity-100"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}
