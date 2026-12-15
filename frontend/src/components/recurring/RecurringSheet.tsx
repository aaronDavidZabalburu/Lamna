import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
  accountsApi,
  ApiError,
  categoriesApi,
  recurringApi,
  type RecurringFrequency,
} from '@/api';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, parseDecimalAmount } from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';

export interface RecurringSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FREQUENCIES: { id: RecurringFrequency; label: string }[] = [
  { id: 'SEMANAL', label: 'Semanal' },
  { id: 'MENSUAL', label: 'Mensual' },
  { id: 'ANUAL', label: 'Anual' },
];

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function frequencyLabel(item: { frequency: RecurringFrequency; dayOfExecution: number; monthOfExecution: number | null }): string {
  if (item.frequency === 'SEMANAL') return 'Cada semana';
  if (item.frequency === 'ANUAL') {
    const month = item.monthOfExecution ? MONTHS[item.monthOfExecution - 1] : '';
    return `Cada año · ${item.dayOfExecution} de ${month}`;
  }
  return `Cada mes · día ${item.dayOfExecution}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Movimientos recurrentes (v3, Bloque 4): suscripciones, alquiler, nómina.
 * Se ejecutan solos en su fecha; aquí se crean, pausan y eliminan.
 */
export function RecurringSheet({ open, onOpenChange }: RecurringSheetProps) {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();

  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState<'GASTO' | 'INGRESO'>('GASTO');
  const [concept, setConcept] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [accountId, setAccountId] = useState('');
  const [category, setCategory] = useState('OTROS');
  const [frequency, setFrequency] = useState<RecurringFrequency>('MENSUAL');
  const [day, setDay] = useState(new Date().getDate());
  const [month, setMonth] = useState(new Date().getMonth() + 1);

  const recurringQuery = useQuery({
    queryKey: ['recurring'],
    queryFn: ({ signal }) => recurringApi.list(signal),
    enabled: open,
  });
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: ({ signal }) => accountsApi.list(signal),
    enabled: open,
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
    enabled: open,
  });

  const items = recurringQuery.data ?? [];
  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data?.categories ?? [];
  const monthlyTotal = items
    .filter((i) => i.active && i.type === 'GASTO')
    .reduce((sum, i) => sum + (i.frequency === 'MENSUAL' ? i.amount : i.frequency === 'SEMANAL' ? i.amount * 4.33 : i.amount / 12), 0);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === accountId)) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['recurring'] });
    await invalidateFinancialQueries(queryClient);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      recurringApi.create({
        accountId,
        concept: concept.trim(),
        amount: parseDecimalAmount(amountInput),
        type,
        category,
        frequency,
        dayOfExecution: day,
        monthOfExecution: frequency === 'ANUAL' ? month : null,
      }),
    onSuccess: async () => {
      await invalidate();
      toast.success('Recurrente creado: se registrará solo en su fecha');
      setShowForm(false);
      setConcept('');
      setAmountInput('');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo crear el recurrente');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => recurringApi.toggle(id),
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => recurringApi.remove(id),
    onSuccess: async () => {
      await invalidate();
      toast.success('Recurrente eliminado');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar');
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const amount = parseDecimalAmount(amountInput);
    if (!concept.trim()) return toast.error('Escribe un concepto');
    if (!Number.isFinite(amount) || amount <= 0) return toast.error('Introduce un importe mayor que 0');
    if (!accountId) return toast.error('Selecciona una cuenta');
    createMutation.mutate();
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
          <div className="flex shrink-0 justify-center pt-3 pb-1.5">
            <div className="h-1 w-10 rounded-full bg-text-muted/35" />
          </div>

          <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3">
            <div>
              <Drawer.Title className="text-lg font-bold tracking-tight text-text-primary">
                Recurrentes
              </Drawer.Title>
              <Drawer.Description className="text-xs text-text-muted">
                {items.length === 0
                  ? 'Suscripciones, alquiler, nómina… se registran solos'
                  : `Gasto fijo aprox. ${formatCurrency(monthlyTotal, hideBalances)}/mes`}
              </Drawer.Description>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Cerrar panel"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-text-primary"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-6">
            {recurringQuery.isPending ? (
              <p className="py-8 text-center text-sm text-text-muted">Cargando recurrentes…</p>
            ) : items.length === 0 && !showForm ? (
              <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container-high p-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                  <Icon name="event_repeat" filled size={28} />
                </span>
                <p className="text-sm font-semibold">Aún no tienes recurrentes</p>
                <p className="text-xs text-text-muted">
                  Crea el primero y Lamna lo registrará automáticamente en su fecha.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-[20px] bg-surface-container-high px-4 py-3.5 ${
                      item.active ? '' : 'opacity-55'
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                        item.type === 'INGRESO'
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-accent-container text-on-accent-container'
                      }`}
                    >
                      <Icon name={item.type === 'INGRESO' ? 'arrow_downward' : 'event_repeat'} filled size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{item.concept}</p>
                      <p className="text-xs text-text-muted">
                        {frequencyLabel(item)}
                        {item.active && item.nextExecution
                          ? ` · próximo ${formatDate(item.nextExecution)}`
                          : ' · pausado'}
                        {item.accountName ? ` · ${item.accountName}` : ''}
                      </p>
                      {item.lastError && (
                        <p className="text-xs font-semibold text-danger">{item.lastError}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {item.type === 'INGRESO' ? '+' : '−'}
                      {formatCurrency(item.amount, hideBalances)}
                    </span>
                    <button
                      type="button"
                      aria-label={item.active ? 'Pausar recurrente' : 'Reactivar recurrente'}
                      onClick={() => toggleMutation.mutate(item.id)}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container text-text-muted transition-colors hover:text-text-primary"
                    >
                      <Icon name={item.active ? 'pause' : 'play_arrow'} size={18} />
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar recurrente"
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container text-text-muted transition-colors hover:text-danger"
                    >
                      <Icon name="delete" size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showForm ? (
              <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4 rounded-[24px] bg-surface-container-high p-4">
                <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-container p-1">
                  {(['GASTO', 'INGRESO'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`cursor-pointer rounded-full py-2 text-xs font-semibold transition-colors ${
                        type === t ? 'bg-primary text-on-primary' : 'text-text-muted'
                      }`}
                    >
                      {t === 'GASTO' ? 'Gasto' : 'Ingreso'}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  maxLength={255}
                  autoFocus
                  placeholder="Concepto: Netflix, alquiler, nómina…"
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  className="w-full rounded-full bg-surface-container px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted"
                />

                <div className="flex items-center gap-2">
                  <div className="flex flex-1 items-center gap-1 rounded-full bg-surface-container px-4 py-3">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent text-base font-bold tabular-nums outline-none placeholder:text-text-muted"
                    />
                    <span className="font-bold text-text-muted">€</span>
                  </div>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                    className="cursor-pointer rounded-full bg-surface-container px-4 py-3 text-sm font-semibold outline-none"
                    aria-label="Frecuencia"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex flex-1 items-center gap-2 rounded-full bg-surface-container px-4 py-2.5 text-sm">
                    <span className="text-text-muted">Día</span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={day}
                      onChange={(e) => setDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                      className="w-14 bg-transparent font-bold tabular-nums outline-none"
                    />
                  </label>
                  {frequency === 'ANUAL' && (
                    <select
                      value={month}
                      onChange={(e) => setMonth(Number(e.target.value))}
                      className="flex-1 cursor-pointer rounded-full bg-surface-container px-4 py-3 text-sm font-semibold capitalize outline-none"
                      aria-label="Mes"
                    >
                      {MONTHS.map((name, i) => (
                        <option key={name} value={i + 1}>{name}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
                  {accounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setAccountId(acc.id)}
                      className={`shrink-0 cursor-pointer rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                        accountId === acc.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container text-text-primary'
                      }`}
                    >
                      {acc.name}
                    </button>
                  ))}
                </div>

                <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.key)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                        category === cat.key
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container text-text-primary'
                      }`}
                    >
                      <Icon name={cat.icon} filled={category === cat.key} size={15} />
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="h-12 flex-1 cursor-pointer rounded-full bg-surface-container text-sm font-semibold text-text-muted"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="inline-flex h-12 flex-[2] cursor-pointer items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
                  >
                    <Icon name="event_repeat" size={18} />
                    <span>{createMutation.isPending ? 'Creando…' : 'Crear recurrente'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-4 inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-on-primary transition-opacity hover:opacity-95"
              >
                <Icon name="add" size={20} />
                <span>Nuevo recurrente</span>
              </button>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
