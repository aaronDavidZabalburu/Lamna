import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, budgetsApi, categoriesApi } from '@/api';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, parseDecimalAmount } from '@/utils/formatters';

/**
 * Presupuestos suaves por categoría (v3, Bloque 4): límite mensual
 * orientativo con barra de progreso. No bloquea gastos, solo avisa.
 */
export function BudgetsCard() {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: ({ signal }) => budgetsApi.list(signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
  });

  const budgets = budgetsQuery.data ?? [];
  const categories = categoriesQuery.data?.categories ?? [];
  const categoryByKey = new Map(categories.map((c) => [c.key, c]));
  const withoutBudget = categories.filter(
    (c) => !budgets.some((b) => b.category === c.key),
  );

  const upsertMutation = useMutation({
    mutationFn: ({ category, limit }: { category: string; limit: number }) =>
      budgetsApi.upsert(category, limit),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setEditingCategory(null);
      setShowAdd(false);
      setLimitInput('');
      toast.success('Presupuesto guardado');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo guardar el presupuesto');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (category: string) => budgetsApi.remove(category),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setEditingCategory(null);
      toast.success('Presupuesto eliminado');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar');
    },
  });

  const saveLimit = (category: string) => {
    const limit = parseDecimalAmount(limitInput);
    if (!Number.isFinite(limit) || limit <= 0) {
      toast.error('Introduce un límite mayor que 0');
      return;
    }
    upsertMutation.mutate({ category, limit });
  };

  const startEdit = (category: string, currentLimit?: number) => {
    setEditingCategory(category);
    setLimitInput(currentLimit ? String(currentLimit).replace('.', ',') : '');
  };

  const limitForm = (category: string, deletable: boolean) => (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex flex-1 items-center gap-1 rounded-full bg-surface-container-high px-4 py-2.5">
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          placeholder="Límite mensual"
          value={limitInput}
          onChange={(e) => setLimitInput(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base font-bold tabular-nums outline-none placeholder:text-text-muted"
        />
        <span className="font-bold text-text-muted">€/mes</span>
      </div>
      <button
        type="button"
        onClick={() => saveLimit(category)}
        disabled={upsertMutation.isPending}
        className="h-11 shrink-0 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
      >
        Guardar
      </button>
      {deletable && (
        <button
          type="button"
          aria-label="Eliminar presupuesto"
          onClick={() => deleteMutation.mutate(category)}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-danger"
        >
          <Icon name="delete" size={19} />
        </button>
      )}
    </div>
  );

  return (
    <Card variant="tonal" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight">Presupuestos</h2>
          <p className="text-xs text-text-muted">Límites suaves por categoría, este mes</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Icon name="savings" filled size={20} />
        </span>
      </div>

      {budgetsQuery.isPending ? (
        <p className="py-2 text-sm text-text-muted">Cargando presupuestos…</p>
      ) : budgets.length === 0 ? (
        <p className="text-sm text-text-muted">
          Pon un límite mensual a una categoría y Lamna te enseñará cómo vas. Sin bloquear nada.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {budgets.map((budget) => {
            const cat = categoryByKey.get(budget.category);
            const over = budget.percentUsed >= 100;
            const near = budget.percentUsed >= 80 && !over;
            return (
              <div key={budget.category}>
                <button
                  type="button"
                  onClick={() =>
                    editingCategory === budget.category
                      ? setEditingCategory(null)
                      : startEdit(budget.category, budget.monthlyLimit)
                  }
                  className="flex w-full cursor-pointer items-center gap-3 text-left"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: cat?.colorHex ?? '#6D28D9' }}
                  >
                    <Icon name={cat?.icon ?? 'category'} filled size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {cat?.name ?? budget.category}
                    </span>
                    <span className={`block text-xs tabular-nums ${over ? 'font-bold text-danger' : 'text-text-muted'}`}>
                      {formatCurrency(budget.spentThisMonth, hideBalances)} de{' '}
                      {formatCurrency(budget.monthlyLimit, hideBalances)}
                      {over
                        ? ' · límite superado'
                        : near
                          ? ' · casi al límite'
                          : ` · quedan ${formatCurrency(budget.monthlyLimit - budget.spentThisMonth, hideBalances)}`}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      over
                        ? 'bg-danger-container text-on-danger-container'
                        : near
                          ? 'bg-accent-container text-on-accent-container'
                          : 'bg-surface-container-high text-text-muted'
                    }`}
                  >
                    {Math.round(budget.percentUsed)}%
                  </span>
                </button>
                <ProgressBar
                  valor={budget.percentUsed}
                  tono={over ? 'danger' : near ? 'ambar' : 'primary'}
                  className="mt-2"
                />
                {editingCategory === budget.category && limitForm(budget.category, true)}
              </div>
            );
          })}
        </div>
      )}

      {showAdd ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold text-text-muted">Elige categoría</p>
          <div className="flex flex-wrap gap-2">
            {withoutBudget.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => startEdit(cat.key)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                  editingCategory === cat.key
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                }`}
              >
                <Icon name={cat.icon} filled={editingCategory === cat.key} size={15} />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
          {editingCategory && withoutBudget.some((c) => c.key === editingCategory) &&
            limitForm(editingCategory, false)}
          <button
            type="button"
            onClick={() => {
              setShowAdd(false);
              setEditingCategory(null);
            }}
            className="self-start text-xs font-semibold text-text-muted"
          >
            Cancelar
          </button>
        </div>
      ) : (
        withoutBudget.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-surface-container-high text-sm font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
          >
            <Icon name="add" size={18} />
            <span>Añadir presupuesto</span>
          </button>
        )
      )}
    </Card>
  );
}
