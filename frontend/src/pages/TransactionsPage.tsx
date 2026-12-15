import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  accountsApi,
  banksApi,
  categoriesApi,
  transactionsApi,
  type BankInfo,
  type CategoryItemResponse,
  type TransactionResponse,
  type TransactionType,
} from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { useQuickAction } from '@/components/layout/AppShell';
import { TransactionEditSheet } from '@/components/transactions/TransactionEditSheet';
import { RecurringSheet } from '@/components/recurring/RecurringSheet';
import { ImportSheet } from '@/components/import/ImportSheet';
import { Icon } from '@/components/ui/Icon';
import { BotonCabecera, CabeceraPagina, HojaPagina, Pagina } from '@/components/layout/Pagina';
import { usePrivacy } from '@/context/PrivacyContext';
import {
  extractIsoDate,
  formatCurrency,
  formatDayGroupLabel,
  formatSignedCurrency,
  getCategoryIcon,
} from '@/utils/formatters';

type TypeFilter = 'ALL' | 'GASTO' | 'INGRESO';

const PAGE_SIZE = 20;

const MONTH_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
});

function getMonthBounds(year: number, monthIndex: number): { from: string; to: string; label: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  const from = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(first.getDate())}`;
  const to = `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
  const rawLabel = MONTH_FORMATTER.format(first);
  const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
  return { from, to, label };
}

export function TransactionsPage() {
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const { hideBalances } = usePrivacy();
  const { openQuickAction } = useQuickAction();

  const now = new Date();
  const [searchRaw, setSearchRaw] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [filterByMonth, setFilterByMonth] = useState<boolean>(false);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [editingTx, setEditingTx] = useState<TransactionResponse | null>(null);

  // Debounce 300ms en el buscador
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchRaw.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchRaw]);

  const monthBounds = useMemo(
    () => getMonthBounds(monthCursor.year, monthCursor.month),
    [monthCursor.year, monthCursor.month],
  );

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: ({ signal }) => accountsApi.list(signal),
  });

  const banksQuery = useQuery({
    queryKey: ['banks'],
    queryFn: ({ signal }) => banksApi.list(undefined, signal),
    staleTime: 30 * 60 * 1000,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
    staleTime: 10 * 60 * 1000,
  });

  const bankMap = useMemo(() => {
    const map = new Map<string, BankInfo>();
    for (const bank of banksQuery.data ?? []) {
      map.set(bank.code, bank);
    }
    return map;
  }, [banksQuery.data]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryItemResponse>();
    for (const cat of categoriesQuery.data?.categories ?? []) {
      map.set(cat.key, cat);
    }
    return map;
  }, [categoriesQuery.data]);

  const queryParams = useMemo(() => {
    const type: TransactionType | undefined = typeFilter === 'ALL' ? undefined : typeFilter;
    return {
      type,
      accountId: selectedAccountId || undefined,
      search: debouncedSearch || undefined,
      from: filterByMonth ? monthBounds.from : undefined,
      to: filterByMonth ? monthBounds.to : undefined,
      size: PAGE_SIZE,
    };
  }, [typeFilter, selectedAccountId, debouncedSearch, filterByMonth, monthBounds.from, monthBounds.to]);

  const transactionsQuery = useInfiniteQuery({
    queryKey: ['transactions', queryParams],
    queryFn: ({ pageParam, signal }) =>
      transactionsApi.list({ ...queryParams, page: pageParam }, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.last ? undefined : lastPage.page + 1),
  });

  const allTransactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((p) => p.content) ?? [],
    [transactionsQuery.data],
  );

  const totalElements = transactionsQuery.data?.pages[0]?.totalElements ?? 0;

  // Agrupación por día (ISO yyyy-MM-dd) conservando orden descendente del backend
  const groupedByDay = useMemo(() => {
    const groups: { dayKey: string; label: string; items: TransactionResponse[] }[] = [];
    const indexByDay = new Map<string, number>();

    for (const tx of allTransactions) {
      const dayKey = extractIsoDate(tx.date);
      const existingIdx = indexByDay.get(dayKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(tx);
      } else {
        indexByDay.set(dayKey, groups.length);
        groups.push({
          dayKey,
          label: formatDayGroupLabel(dayKey),
          items: [tx],
        });
      }
    }
    return groups;
  }, [allTransactions]);

  const [exporting, setExporting] = useState(false);

  // Exportar a CSV todo lo que coincide con los filtros actuales (v3)
  const exportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const rows: TransactionResponse[] = [];
      let page = 0;
      for (;;) {
        const res = await transactionsApi.list({ ...queryParams, size: 100, page });
        rows.push(...res.content);
        if (res.last || res.content.length === 0) break;
        page += 1;
      }
      if (rows.length === 0) {
        toast.error('No hay movimientos que exportar con estos filtros');
        return;
      }
      const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const header = 'Fecha;Concepto;Tipo;Categoría;Cuenta;Importe';
      const lines = rows.map((tx) => {
        const signed = tx.type === 'GASTO' ? -tx.amount : tx.amount;
        return [
          extractIsoDate(tx.date),
          escape(tx.concept),
          tx.type,
          escape(categoryMap.get(tx.category)?.name ?? tx.category),
          escape(tx.accountName ?? ''),
          signed.toFixed(2).replace('.', ','),
        ].join(';');
      });
      const csv = '\uFEFF' + [header, ...lines].join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `lamna-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${rows.length} movimientos exportados a CSV`);
    } catch {
      toast.error('No se pudo exportar. Inténtalo de nuevo.');
    } finally {
      setExporting(false);
    }
  };

  const shiftMonth = (delta: number) => {
    setFilterByMonth(true);
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const accounts = accountsQuery.data ?? [];
  const hasActiveFilters =
    typeFilter !== 'ALL' || Boolean(selectedAccountId) || Boolean(debouncedSearch) || filterByMonth;

  return (
    <>
      <Pagina>
        <CabeceraPagina
          titulo="Movimientos"
          subtitulo={
            transactionsQuery.isPending
              ? 'Cargando historial…'
              : `${totalElements} ${totalElements === 1 ? 'movimiento' : 'movimientos'}`
          }
          acciones={
            <div className="flex items-center gap-2">
              <BotonCabecera variante="cristal" onClick={() => setRecurringOpen(true)}>
                <Icon name="event_repeat" size={18} />
                <span>Recurrentes</span>
              </BotonCabecera>
              <BotonCabecera variante="blanco" onClick={() => openQuickAction('GASTO')}>
                <Icon name="add" size={18} />
                <span>Añadir</span>
              </BotonCabecera>
            </div>
          }
        />
        <HojaPagina>
        {/* Buscador píldora */}
        <div className="relative">
          <Icon
            name="search"
            size={20}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={searchRaw}
            onChange={(e) => setSearchRaw(e.target.value)}
            placeholder="Buscar por concepto o categoría…"
            className="w-full rounded-full bg-surface-container py-3 pr-10 pl-11 text-base text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-high"
          />
          {searchRaw && (
            <button
              type="button"
              onClick={() => setSearchRaw('')}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-3 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted hover:text-text-primary"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        {/* Fila horizontal de chips de filtro: Tipo + Mes */}
        <div className="flex flex-col gap-2.5">
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {(
              [
                { value: 'ALL', label: 'Todos' },
                { value: 'GASTO', label: 'Gastos' },
                { value: 'INGRESO', label: 'Ingresos' },
              ] as const
            ).map((chip) => {
              const active = typeFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setTypeFilter(chip.value)}
                  className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-text-muted hover:bg-surface-container-high hover:text-text-primary'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}

            <span className="h-5 w-px shrink-0 bg-surface-container-highest" aria-hidden="true" />

            {/* Selector compacto de Mes */}
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-container p-1">
              <button
                type="button"
                onClick={() => setFilterByMonth((prev) => !prev)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  filterByMonth
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Icon name="calendar_month" size={15} />
                <span>{filterByMonth ? monthBounds.label : 'Todo el historial'}</span>
              </button>
              {filterByMonth && (
                <>
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Mes anterior"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-muted hover:bg-surface-container-high hover:text-text-primary"
                  >
                    <Icon name="chevron_left" size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="Mes siguiente"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-text-muted hover:bg-surface-container-high hover:text-text-primary"
                  >
                    <Icon name="chevron_right" size={18} />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container transition-opacity hover:opacity-90"
            >
              <Icon name="upload_file" size={15} />
              <span>Importar extracto</span>
            </button>

            <button
              type="button"
              onClick={exportCsv}
              disabled={exporting}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-xs font-semibold text-text-muted transition-colors hover:bg-surface-container-high hover:text-text-primary disabled:opacity-50"
            >
              <Icon name="download" size={15} />
              <span>{exporting ? 'Exportando…' : 'CSV'}</span>
            </button>
          </div>

          {/* Selector horizontal compacto de Cuenta bancaria con BankLogo */}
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

        {/* Estado de carga inicial */}
        {transactionsQuery.isPending && (
          <div className="flex flex-col gap-3 animate-pulse">
            {[1, 2, 3].map((group) => (
              <div key={group} className="rounded-[24px] bg-surface-container p-4">
                <div className="mb-3 h-4 w-24 rounded-full bg-surface-container-high" />
                <div className="flex flex-col gap-2.5">
                  <div className="h-14 rounded-2xl bg-surface-container-high" />
                  <div className="h-14 rounded-2xl bg-surface-container-high" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Estado de error */}
        {transactionsQuery.isError && (
          <div className="flex flex-col items-start gap-3 rounded-[24px] bg-surface-container p-6">
            <p className="text-sm font-semibold text-danger">
              No se pudieron cargar tus movimientos.
            </p>
            <button
              type="button"
              onClick={() => transactionsQuery.refetch()}
              className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Estado vacío */}
        {!transactionsQuery.isPending && !transactionsQuery.isError && groupedByDay.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container px-6 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-high text-text-muted">
              <Icon name="receipt_long" size={28} />
            </span>
            <p className="text-base font-bold">Sin movimientos que mostrar</p>
            <p className="max-w-xs text-xs text-text-muted">
              {hasActiveFilters
                ? 'Prueba a limpiar alguno de los filtros activos o cambia el mes seleccionado.'
                : 'Añade tu primer gasto, ingreso o escanea un ticket desde el botón +.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchRaw('');
                  setDebouncedSearch('');
                  setTypeFilter('ALL');
                  setSelectedAccountId('');
                  setFilterByMonth(false);
                }}
                className="cursor-pointer rounded-full bg-surface-container-high px-5 py-2.5 text-xs font-semibold text-text-primary hover:bg-surface-container-highest"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        )}

        {/* Lista agrupada por día */}
        {groupedByDay.length > 0 && (
          <div className="flex flex-col gap-4">
            {groupedByDay.map((group) => (
              <div key={group.dayKey} className="flex flex-col gap-2">
                <h2 className="px-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  {group.label}
                </h2>
                <div className="flex flex-col gap-0.5 rounded-[24px] bg-surface-container p-2.5 sm:p-3">
                  {group.items.map((tx) => {
                    const bankInfo = tx.accountBankCode
                      ? bankMap.get(tx.accountBankCode)
                      : undefined;
                    const catMeta = categoryMap.get(tx.category);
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

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => setEditingTx(tx)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] px-2.5 py-2.5 text-left transition-colors hover:bg-surface-container-high active:scale-[0.995]"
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
                            <span
                              style={{ color: catMeta?.colorHex }}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-container-high text-primary"
                            >
                              <Icon
                                name={catMeta?.icon ?? getCategoryIcon(tx.category)}
                                filled
                                size={20}
                              />
                            </span>
                          )}

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-text-primary">
                              {tx.concept}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                              <span className="truncate">{tx.accountName ?? 'Cuenta'}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-medium text-text-primary">
                                <span
                                  style={{ color: catMeta?.colorHex }}
                                  className="inline-flex"
                                >
                                  <Icon
                                    name={catMeta?.icon ?? getCategoryIcon(tx.category)}
                                    size={12}
                                  />
                                </span>
                                {catMeta?.name ?? tx.category}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className={`shrink-0 text-sm font-bold tabular-nums ${amountColor}`}>
                          {amountText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Paginación: Cargar más */}
            {transactionsQuery.hasNextPage && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={transactionsQuery.isFetchingNextPage}
                  onClick={() => transactionsQuery.fetchNextPage()}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-surface-container px-6 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-container-high disabled:opacity-60"
                >
                  <Icon
                    name="expand_more"
                    size={20}
                    className={transactionsQuery.isFetchingNextPage ? 'animate-spin' : ''}
                  />
                  <span>
                    {transactionsQuery.isFetchingNextPage ? 'Cargando más…' : 'Cargar más movimientos'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
        </HojaPagina>
      </Pagina>

      {/* Bottom Sheet de edición / eliminación */}
      <TransactionEditSheet transaction={editingTx} onClose={() => setEditingTx(null)} />
      <RecurringSheet open={recurringOpen} onOpenChange={setRecurringOpen} />
      <ImportSheet
        open={importOpen}
        onOpenChange={setImportOpen}
        initialAccountId={selectedAccountId || undefined}
      />
    </>
  );
}
