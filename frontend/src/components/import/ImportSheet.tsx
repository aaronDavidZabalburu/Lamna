import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { accountsApi, aiApi, ApiError, categoriesApi, transactionsApi } from '@/api';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency } from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';
import { parseStatementFile, type ParsedMovement } from '@/utils/statementParser';

export interface ImportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Cuenta preseleccionada (la del filtro de Movimientos, si hay). */
  initialAccountId?: string;
}

interface PreviewRow extends ParsedMovement {
  key: string;
  category: string;
  selected: boolean;
  duplicate: boolean;
}

/** Reglas: patrón en el concepto -> patrón en el nombre/clave de la categoría. */
const KEYWORD_CATEGORIES: [RegExp, RegExp][] = [
  [/mercadona|eroski|carrefour|lidl|aldi|alcampo|supermercado|panaderia|panadería|alimentacion|alimentación/i, /supermercado|alimentacion|comida|compra semanal/i],
  [/restaurante|cafeteria|cafetería|cena|glovo|uber eats|just eat|mcdonald|burger|aramark|bar\b|bares|kebab|pizza/i, /restaurante|bares|bar\b|comer fuera|ocio gastronomico/i],
  [/gasolina|repsol|cepsa|parking|peaje|metro|autobus|autobús|renfe|taxi|uber|cabify|transporte/i, /transporte|coche|gasolina/i],
  [/netflix|spotify|hbo|disney|amazon prime|youtube|google\*|apple|playstation|xbox|steam|suscripcion|suscripción/i, /suscripcion|streaming/i],
  [/farmacia|clinica|clínica|dentista|medico|médico|hospital|salud/i, /salud|farmacia/i],
  [/alquiler|hipoteca|comunidad|iberdrola|endesa|naturgy|movistar|vodafone|orange|jazztel|digi|luz|agua|internet/i, /hogar|vivienda|alquiler|facturas/i],
  [/nomina|nómina|salario/i, /nomina|ingreso|salario/i],
  [/gimnasio|gym|deporte|decathlon/i, /deporte|gimnasio|gym/i],
  [/peluqueria|peluquería|unas|uñas|pelo|barberia|barbería|estetica|estética/i, /cuidado personal|belleza|peluqueria/i],
  [/amazon|zara|bershka|pull|shein|aliexpress|ikea|leroy|compras|galerias|galerías|tienda/i, /compras|ropa|tienda/i],
  [/bizum|transferencia|traspaso/i, /transferencia|bizum|traspaso/i],
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function suggestCategory(
  concept: string,
  history: { concept: string; category: string }[],
  categories: { key: string; name: string }[],
): string {
  const validKeys = new Set(categories.map((c) => c.key));
  const key = normalize(concept);
  const fromHistory = history.find((t) => {
    const known = normalize(t.concept).split('·')[0].trim();
    return known.length >= 3 && key.includes(known);
  });
  if (fromHistory && validKeys.has(fromHistory.category)) return fromHistory.category;

  for (const [conceptPattern, categoryPattern] of KEYWORD_CATEGORIES) {
    if (!conceptPattern.test(concept)) continue;
    const match = categories.find(
      (c) => categoryPattern.test(normalize(c.name)) || categoryPattern.test(normalize(c.key)),
    );
    if (match) return match.key;
  }
  const otros = categories.find((c) => normalize(c.name) === 'otros' || c.key === 'OTROS');
  return otros?.key ?? categories[0]?.key ?? 'OTROS';
}

/**
 * Importador de extractos bancarios (v3): CSV, Excel o PDF del banco,
 * vista previa con categorías sugeridas y duplicados marcados.
 */
export function ImportSheet({ open, onOpenChange, initialAccountId }: ImportSheetProps) {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [finalBalance, setFinalBalance] = useState<number | null>(null);
  const [adjustBalance, setAdjustBalance] = useState(true);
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

  // Al abrir, la cuenta destino es la del filtro de Movimientos si hay una
  // elegida; si no, la última usada. Antes siempre era la última usada y
  // los movimientos podían acabar en otra cuenta sin darse cuenta.
  useEffect(() => {
    if (!open || accounts.length === 0) return;
    if (initialAccountId && accounts.some((a) => a.id === initialAccountId)) {
      setAccountId(initialAccountId);
    } else if (!accounts.some((a) => a.id === accountId)) {
      const lastUsed = localStorage.getItem('lamna:lastAccountId');
      setAccountId(
        lastUsed && accounts.some((a) => a.id === lastUsed) ? lastUsed : accounts[0].id,
      );
    }
    // Solo al abrir el panel o al cargar las cuentas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, accounts, initialAccountId]);

  const selectedRows = rows.filter((r) => r.selected);
  const selectedTotal = selectedRows.reduce((sum, r) => sum + r.amount, 0);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setFileName(file.name);
    try {
      const { movements, finalBalance: detectedBalance } = await parseStatementFile(file);
      setFinalBalance(detectedBalance);
      if (movements.length === 0) {
        toast.error('No he encontrado movimientos en ese archivo');
        setRows([]);
        setFinalBalance(null);
        return;
      }
      const otrosKey =
        categories.find((c) => normalize(c.name) === 'otros' || c.key === 'OTROS')?.key ??
        'OTROS';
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
            category: suggestCategory(m.concept, history, categories),
            selected: !duplicate,
            duplicate,
          };
        }),
      );
      toast.success(`${movements.length} movimientos detectados`);
      void categorizeWithAi(movements, otrosKey);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer el archivo');
      setRows([]);
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const [aiCategorizing, setAiCategorizing] = useState(false);

  // Los que las reglas locales no resuelven se categorizan solos con la IA,
  // agrupando por concepto para no repetir llamadas.
  const categorizeWithAi = async (movements: ParsedMovement[], otrosKey: string) => {
    const pending = new Map<string, ParsedMovement>();
    for (const m of movements) {
      if (suggestCategory(m.concept, historyQuery.data?.content ?? [], categories) === otrosKey) {
        pending.set(m.concept.toLowerCase(), m);
      }
    }
    if (pending.size === 0) return;
    setAiCategorizing(true);
    try {
      const validKeys = new Set(categories.map((c) => c.key));
      const results = await Promise.allSettled(
        [...pending.values()].map(async (m) => {
          const res = await aiApi.categorize({
            concept: m.concept,
            type: m.amount >= 0 ? 'INGRESO' : 'GASTO',
          });
          return { concept: m.concept.toLowerCase(), category: res.category };
        }),
      );
      const byConcept = new Map<string, string>();
      for (const result of results) {
        if (result.status === 'fulfilled' && validKeys.has(result.value.category)) {
          byConcept.set(result.value.concept, result.value.category);
        }
      }
      if (byConcept.size > 0) {
        setRows((prev) =>
          prev.map((r) =>
            r.category === otrosKey && byConcept.has(r.concept.toLowerCase())
              ? { ...r, category: byConcept.get(r.concept.toLowerCase())! }
              : r,
          ),
        );
        toast.success(`IA: ${byConcept.size} conceptos categorizados automáticamente`);
      }
    } finally {
      setAiCategorizing(false);
    }
  };

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const balanceAdjustment =
    finalBalance !== null && selectedAccount
      ? Math.round((finalBalance - (selectedAccount.balance + selectedTotal)) * 100) / 100
      : 0;

  const importMutation = useMutation({
    mutationFn: async () => {
      const items = [...selectedRows]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((r) => ({
          accountId,
          concept: r.concept.slice(0, 255),
          amount: Math.abs(r.amount),
          type: r.amount >= 0 ? ('INGRESO' as const) : ('GASTO' as const),
          category: r.category,
          date: r.date,
        }));
      // El extracto trae el saldo final pero no el inicial: si la cuenta
      // parte de otro saldo, se crea un ajuste fechado antes del primer
      // movimiento para que el saldo cuadre con el banco.
      if (adjustBalance && balanceAdjustment !== 0 && selectedRows.length > 0) {
        const firstDate = [...selectedRows].sort((a, b) => a.date.localeCompare(b.date))[0].date;
        const dayBefore = new Date(`${firstDate}T00:00:00`);
        dayBefore.setDate(dayBefore.getDate() - 1);
        items.unshift({
          accountId,
          concept: 'Saldo inicial (ajuste del extracto)',
          amount: Math.abs(balanceAdjustment),
          type: balanceAdjustment >= 0 ? ('INGRESO' as const) : ('GASTO' as const),
          category: rows[0]?.category ?? 'OTROS',
          date: dayBefore.toISOString().slice(0, 10),
        });
      }
      return transactionsApi.createBulk(items);
    },
    onSuccess: async (res) => {
      await invalidateFinancialQueries(queryClient);
      if (res.failed > 0) {
        toast.error(
          `${res.created} importados, ${res.failed} fallaron: ${res.errors[0] ?? 'revisa los movimientos'}`,
        );
      } else {
        toast.success(`${res.created} movimientos importados`);
      }
      setRows([]);
      setFileName('');
      setFinalBalance(null);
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
                    {selectedRows.length} de {rows.length} seleccionados
                    {aiCategorizing && ' · categorizando con IA…'}{' '}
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

                {finalBalance !== null && balanceAdjustment !== 0 && (
                  <button
                    type="button"
                    onClick={() => setAdjustBalance((prev) => !prev)}
                    className="mt-4 flex w-full cursor-pointer items-start gap-3 rounded-[18px] bg-surface-container-high px-4 py-3 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        adjustBalance
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container text-text-muted'
                      }`}
                    >
                      <Icon name={adjustBalance ? 'check' : 'add'} size={14} />
                    </span>
                    <span className="text-xs leading-relaxed text-text-muted">
                      El extracto termina con saldo{' '}
                      <strong className="text-text-primary tabular-nums">
                        {formatCurrency(finalBalance, hideBalances)}
                      </strong>
                      . Crear un ajuste de saldo inicial de{' '}
                      <strong className="text-text-primary tabular-nums">
                        {formatCurrency(balanceAdjustment, hideBalances)}
                      </strong>{' '}
                      para que la cuenta cuadre con el banco.
                    </span>
                  </button>
                )}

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
                      : `Importar ${selectedRows.length} en ${accounts.find((a) => a.id === accountId)?.name ?? 'la cuenta'}`}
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
