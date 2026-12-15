import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { accountsApi, ApiError, categoriesApi, transactionsApi } from '@/api';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency } from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';
import { parseStatementFile, type ParsedMovement } from '@/utils/statementParser';

export interface ImportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PreviewRow extends ParsedMovement {
  key: string;
  category: string;
  selected: boolean;
  duplicate: boolean;
}

/** Sugerencias de categoría por palabras clave frecuentes en extractos. */
const KEYWORD_CATEGORIES: [RegExp, string][] = [
  [/mercadona|eroski|carrefour|lidl|aldi|alcampo|dia\b|supermercado|panaderia|panadería/i, 'ALIMENTACION'],
  [/restaurante|bar\b|cafeteria|cafetería|cena|comida|glovo|uber eats|just eat|mcdonald|burger/i, 'RESTAURANTES'],
  [/gasolina|repsol|cepsa|bp\b|shell|parking|peaje|metro|autobus|autobús|renfe|taxi|uber|cabify/i, 'TRANSPORTE'],
  [/netflix|spotify|hbo|disney|amazon prime|youtube|google\*|apple|playstation|xbox|steam/i, 'SUSCRIPCIONES'],
  [/farmacia|clinica|clínica|dentista|medico|médico|hospital/i, 'SALUD'],
  [/alquiler|hipoteca|comunidad|iberdrola|endesa|naturgy|movistar|vodafone|orange|jazztel|digi/i, 'HOGAR'],
  [/nomina|nómina|salario/i, 'NOMINA'],
  [/gimnasio|gym|deporte/i, 'DEPORTE'],
  [/amazon|zara|bershka|pull|shein|aliexpress|ikea|leroy|decathlon/i, 'COMPRAS'],
];

function suggestCategory(
  concept: string,
  history: { concept: string; category: string }[],
  validKeys: Set<string>,
): string {
  const key = concept.toLowerCase();
  const fromHistory = history.find((t) =>
    key.includes(t.concept.trim().toLowerCase().split('·')[0].trim()),
  );
  if (fromHistory && validKeys.has(fromHistory.category)) return fromHistory.category;
  for (const [pattern, category] of KEYWORD_CATEGORIES) {
    if (pattern.test(concept) && validKeys.has(category)) return category;
  }
  return validKeys.has('OTROS') ? 'OTROS' : [...validKeys][0] ?? 'OTROS';
}

/**
 * Importador de extractos bancarios (v3): CSV, Excel o PDF del banco,
 * vista previa con categorías sugeridas y duplicados marcados.
 */
export function ImportSheet({ open, onOpenChange }: ImportSheetProps) {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [parsing, setParsing] = useState(false);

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
  const historyQuery = useQuery({
    queryKey: ['transactions', 'import-history'],
    queryFn: ({ signal }) => transactionsApi.list({ page: 0, size: 200 }, signal),
    enabled: open,
  });

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data?.categories ?? [];
  const categoryByKey = useMemo(
    () => new Map(categories.map((c) => [c.key, c])),
    [categories],
  );

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === accountId)) {
      const lastUsed = localStorage.getItem('lamna:lastAccountId');
      setAccountId(
        lastUsed && accounts.some((a) => a.id === lastUsed) ? lastUsed : accounts[0].id,
      );
    }
  }, [accounts, accountId]);

  const selectedRows = rows.filter((r) => r.selected);
  const selectedTotal = selectedRows.reduce((sum, r) => sum + r.amount, 0);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setFileName(file.name);
    try {
      const movements = await parseStatementFile(file);
      if (movements.length === 0) {
        toast.error('No he encontrado movimientos en ese archivo');
        setRows([]);
        return;
      }
      const validKeys = new Set(categories.map((c) => c.key));
      const history = historyQuery.data?.content ?? [];
      const existing = new Set(
        history.map(
          (t) =>
            `${t.date.slice(0, 10)}|${t.amount.toFixed(2)}|${t.concept.trim().toLowerCase()}`,
        ),
      );
      setRows(
        movements.map((m, i) => {
          const duplicate = existing.has(
            `${m.date}|${Math.abs(m.amount).toFixed(2)}|${m.concept.trim().toLowerCase()}`,
          );
          return {
            ...m,
            key: `${i}-${m.date}-${m.amount}`,
            category: suggestCategory(m.concept, history, validKeys),
            selected: !duplicate,
            duplicate,
          };
        }),
      );
      toast.success(`${movements.length} movimientos detectados`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer el archivo');
      setRows([]);
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const importMutation = useMutation({
    mutationFn: () =>
      transactionsApi.createBulk(
        selectedRows.map((r) => ({
          accountId,
          concept: r.concept.slice(0, 255),
          amount: Math.abs(r.amount),
          type: r.amount >= 0 ? ('INGRESO' as const) : ('GASTO' as const),
          category: r.category,
          date: r.date,
        })),
      ),
    onSuccess: async (res) => {
      await invalidateFinancialQueries(queryClient);
      if (res.failed > 0) {
        toast.error(
          `${res.created} importados, ${res.failed} fallaron. Revisa los movimientos.`,
        );
      } else {
        toast.success(`${res.created} movimientos importados`);
      }
      setRows([]);
      setFileName('');
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo importar el extracto');
    },
  });

  const toggleRow = (key: string) =>
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, selected: !r.selected } : r)),
    );

  const setRowCategory = (key: string, category: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, category } : r)));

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
                Importar extracto
              </Drawer.Title>
              <Drawer.Description className="text-xs text-text-muted">
                CSV, Excel o PDF de tu banco, con vista previa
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
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.xlsx,.xls,.pdf"
              onChange={handleFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center gap-3 rounded-[24px] bg-surface-container-high px-5 py-6 text-center transition-colors hover:bg-surface-container-highest"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Icon name={parsing ? 'hourglass_top' : 'upload_file'} filled size={28} />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-bold">
                  {parsing
                    ? 'Leyendo extracto…'
                    : fileName || 'Sube el extracto de tu banco'}
                </p>
                <p className="text-xs text-text-muted">
                  CSV, Excel o PDF · nada se importa sin tu confirmación
                </p>
              </div>
            </button>

            {rows.length > 0 && (
              <>
                <p className="mt-4 px-1 text-xs font-semibold text-text-muted">
                  Cuenta destino
                </p>
                <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 py-0.5">
                  {accounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setAccountId(acc.id)}
                      className={`shrink-0 cursor-pointer rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                        accountId === acc.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-high text-text-primary'
                      }`}
                    >
                      {acc.name}
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between px-1">
                  <p className="text-xs font-semibold text-text-muted">
                    {selectedRows.length} de {rows.length} seleccionados ·{' '}
                    <span className="tabular-nums">
                      {formatCurrency(selectedTotal, hideBalances)}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRows((prev) =>
                        prev.map((r) => ({ ...r, selected: !r.duplicate })),
                      )
                    }
                    className="cursor-pointer text-xs font-semibold text-primary"
                  >
                    Seleccionar no duplicados
                  </button>
                </div>

                <div className="mt-2 flex flex-col gap-2">
                  {rows.map((row) => {
                    const cat = categoryByKey.get(row.category);
                    return (
                      <div
                        key={row.key}
                        className={`flex items-center gap-3 rounded-[18px] bg-surface-container-high px-3.5 py-3 ${
                          row.selected ? '' : 'opacity-50'
                        }`}
                      >
                        <button
                          type="button"
                          aria-label={row.selected ? 'Deseleccionar' : 'Seleccionar'}
                          onClick={() => toggleRow(row.key)}
                          className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                            row.selected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container text-text-muted'
                          }`}
                        >
                          <Icon name={row.selected ? 'check' : 'add'} size={16} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">{row.concept}</p>
                          <p className="text-xs tabular-nums text-text-muted">
                            {new Date(`${row.date}T00:00:00`).toLocaleDateString('es-ES', {
                              day: 'numeric',
                              month: 'short',
                            })}
                            {row.duplicate && (
                              <span className="ml-1.5 font-semibold text-danger">
                                posible duplicado
                              </span>
                            )}
                          </p>
                          <select
                            value={row.category}
                            onChange={(e) => setRowCategory(row.key, e.target.value)}
                            aria-label="Categoría"
                            className="mt-1 max-w-full cursor-pointer rounded-full bg-surface-container px-2.5 py-1 text-[11px] font-semibold outline-none"
                            style={{ color: cat?.colorHex }}
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.key}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold tabular-nums ${
                            row.amount >= 0 ? 'text-primary' : ''
                          }`}
                        >
                          {row.amount >= 0 ? '+' : '−'}
                          {formatCurrency(Math.abs(row.amount), hideBalances)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={
                    selectedRows.length === 0 || !accountId || importMutation.isPending
                  }
                  onClick={() => importMutation.mutate()}
                  className="mt-4 inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
                >
                  <Icon name="download_done" size={20} />
                  <span>
                    {importMutation.isPending
                      ? 'Importando…'
                      : `Importar ${selectedRows.length} movimientos`}
                  </span>
                </button>
              </>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
