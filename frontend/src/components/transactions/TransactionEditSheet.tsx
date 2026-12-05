import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
  accountsApi,
  ApiError,
  categoriesApi,
  transactionsApi,
  type TransactionResponse,
} from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import {
  extractIsoDate,
  formatCurrency,
  parseDecimalAmount,
  todayIsoDate,
} from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';

export interface TransactionEditSheetProps {
  transaction: TransactionResponse | null;
  onClose: () => void;
}

export function TransactionEditSheet({ transaction, onClose }: TransactionEditSheetProps) {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();

  const [type, setType] = useState<'GASTO' | 'INGRESO'>('GASTO');
  const [amountInput, setAmountInput] = useState('');
  const [concept, setConcept] = useState('');
  const [accountId, setAccountId] = useState('');
  const [category, setCategory] = useState('OTROS');
  const [date, setDate] = useState(todayIsoDate);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const open = transaction !== null;
  const isTransfer =
    transaction?.type === 'TRANSFERENCIA' || Boolean(transaction?.transferGroupId);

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

  useEffect(() => {
    if (!transaction) {
      return;
    }
    setType(transaction.type === 'INGRESO' ? 'INGRESO' : 'GASTO');
    setAmountInput(String(transaction.amount).replace('.', ','));
    setConcept(transaction.concept);
    setAccountId(transaction.accountId ?? '');
    setCategory(transaction.category || 'OTROS');
    setDate(extractIsoDate(transaction.date));
    setConfirmDelete(false);
  }, [transaction]);

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!transaction) {
        throw new Error('No hay transacción seleccionada');
      }
      return transactionsApi.update(transaction.id, {
        accountId,
        concept: concept.trim(),
        amount: parseDecimalAmount(amountInput),
        type,
        category,
        date: date || todayIsoDate(),
      });
    },
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success('Movimiento actualizado');
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo actualizar el movimiento');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!transaction) {
        throw new Error('No hay transacción seleccionada');
      }
      return transactionsApi.remove(transaction.id);
    },
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success(isTransfer ? 'Transferencia revertida y eliminada' : 'Movimiento eliminado');
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar el movimiento');
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedAmount = parseDecimalAmount(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Introduce un importe válido mayor que 0');
      return;
    }
    if (!concept.trim()) {
      toast.error('El concepto es obligatorio');
      return;
    }
    if (!accountId) {
      toast.error('Selecciona una cuenta');
      return;
    }
    updateMutation.mutate();
  };

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data?.categories ?? [];

  return (
    <Drawer.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
          <div className="flex shrink-0 justify-center pt-3 pb-1.5">
            <div className="h-1 w-10 rounded-full bg-text-muted/35" />
          </div>

          <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3">
            <div>
              <Drawer.Title className="text-lg font-bold tracking-tight">
                {isTransfer ? 'Detalle de transferencia' : 'Editar movimiento'}
              </Drawer.Title>
              <Drawer.Description className="text-xs text-text-muted">
                {isTransfer
                  ? 'Las transferencias se revierten eliminándolas'
                  : 'Modifica cualquier dato o elimina el registro'}
              </Drawer.Description>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted hover:text-text-primary"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-6">
            {transaction && isTransfer ? (
              <div className="flex flex-col gap-4 pt-2">
                <div className="rounded-[24px] bg-surface-container-high p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Importe transferido
                  </p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">
                    {formatCurrency(transaction.amount, hideBalances)}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-text-primary">
                    {transaction.concept}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {transaction.accountName ?? 'Cuenta'} · {extractIsoDate(transaction.date)}
                  </p>
                </div>

                <p className="rounded-[20px] bg-surface-container-high px-4 py-3 text-xs leading-relaxed text-text-muted">
                  Las transferencias internas vinculan dos cuentas y no se pueden editar directamente.
                  Si la eliminas, se revertirá el saldo en ambas cuentas automáticamente.
                </p>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-sm font-semibold text-on-danger-container"
                  >
                    <Icon name="delete" size={20} />
                    <span>Eliminar transferencia</span>
                  </button>
                ) : (
                  <div className="flex flex-col gap-2 rounded-[20px] bg-danger-container p-4 text-on-danger-container">
                    <p className="text-center text-xs font-semibold">
                      ¿Revertir el saldo en origen y destino y borrar la transferencia?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-11 cursor-pointer rounded-full bg-surface-container text-xs font-semibold text-text-primary"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate()}
                        className="h-11 cursor-pointer rounded-full bg-danger text-xs font-semibold text-on-danger disabled:opacity-60"
                      >
                        {deleteMutation.isPending ? 'Eliminando…' : 'Sí, eliminar'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
                {/* Toggle Gasto / Ingreso */}
                <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-container-high p-1">
                  {(['GASTO', 'INGRESO'] as const).map((t) => {
                    const active = type === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setType(t)}
                        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'text-text-muted hover:text-text-primary'
                        }`}
                      >
                        <Icon
                          name={t === 'INGRESO' ? 'arrow_downward' : 'arrow_upward'}
                          size={16}
                        />
                        <span>{t === 'INGRESO' ? 'Ingreso' : 'Gasto'}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Importe */}
                <div className="flex flex-col items-center rounded-[24px] bg-surface-container-high px-4 py-4">
                  <label
                    htmlFor="edit-tx-amount"
                    className="text-xs font-semibold uppercase tracking-wider text-text-muted"
                  >
                    Importe
                  </label>
                  <div className="mt-1.5 flex items-baseline justify-center gap-1.5">
                    <input
                      id="edit-tx-amount"
                      type="text"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="w-40 bg-transparent text-center text-3xl font-bold tabular-nums text-text-primary outline-none"
                    />
                    <span className="text-xl font-bold text-text-muted">€</span>
                  </div>
                </div>

                {/* Concepto */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="edit-tx-concept"
                    className="px-1 text-xs font-semibold text-text-muted"
                  >
                    Concepto
                  </label>
                  <input
                    id="edit-tx-concept"
                    type="text"
                    maxLength={255}
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none focus:bg-surface-container-highest"
                  />
                </div>

                {/* Cuenta */}
                <div className="flex flex-col gap-1.5">
                  <span className="px-1 text-xs font-semibold text-text-muted">Cuenta</span>
                  <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5">
                    {accounts.map((acc) => {
                      const selected = acc.id === accountId;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setAccountId(acc.id)}
                          className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-[18px] px-3 py-2 text-left transition-colors ${
                            selected
                              ? 'bg-primary-container text-on-primary-container'
                              : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                          }`}
                        >
                          <BankLogo
                            bankCode={acc.bankCode}
                            brandColor={acc.bank?.brandColor}
                            bankName={acc.bank?.name ?? acc.name}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="max-w-28 truncate text-xs font-bold">{acc.name}</p>
                            <p className="text-[11px] tabular-nums opacity-80">
                              {formatCurrency(acc.balance, hideBalances)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Categoría */}
                <div className="flex flex-col gap-1.5">
                  <span className="px-1 text-xs font-semibold text-text-muted">Categoría</span>
                  <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5">
                    {categories.map((cat) => {
                      const selected = category === cat.key;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.key)}
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                            selected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                          }`}
                        >
                          <span
                            style={{ color: selected ? 'currentColor' : cat.colorHex }}
                            className="inline-flex"
                          >
                            <Icon name={cat.icon} filled={selected} size={16} />
                          </span>
                          <span>{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fecha */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="edit-tx-date"
                    className="px-1 text-xs font-semibold text-text-muted"
                  >
                    Fecha
                  </label>
                  <input
                    id="edit-tx-date"
                    type="date"
                    max={todayIsoDate()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none focus:bg-surface-container-highest"
                  />
                </div>

                {/* Guardar cambios */}
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-55"
                >
                  <Icon name="check" size={20} />
                  <span>{updateMutation.isPending ? 'Guardando…' : 'Guardar cambios'}</span>
                </button>

                {/* Eliminar con confirmación */}
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-xs font-semibold text-on-danger-container"
                  >
                    <Icon name="delete" size={18} />
                    <span>Eliminar movimiento</span>
                  </button>
                ) : (
                  <div className="flex flex-col gap-2 rounded-[20px] bg-danger-container p-4 text-on-danger-container">
                    <p className="text-center text-xs font-semibold">
                      ¿Eliminar este movimiento y ajustar el saldo de la cuenta?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-10 cursor-pointer rounded-full bg-surface-container text-xs font-semibold text-text-primary"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate()}
                        className="h-10 cursor-pointer rounded-full bg-danger text-xs font-semibold text-on-danger disabled:opacity-60"
                      >
                        {deleteMutation.isPending ? 'Eliminando…' : 'Sí, eliminar'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
