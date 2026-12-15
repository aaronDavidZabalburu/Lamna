import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
  accountsApi,
  aiApi,
  ApiError,
  categoriesApi,
  transactionsApi,
  type AiDocumentExtraction,
} from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, parseDecimalAmount, todayIsoDate } from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';
import { enqueueOfflineTransaction } from '@/utils/offlineQueue';

export type QuickActionMode = 'GASTO' | 'INGRESO' | 'TRANSFER' | 'TICKET';

export interface QuickActionPrefill {
  mode?: QuickActionMode;
  concept?: string;
  amount?: string;
  category?: string;
  date?: string;
  accountId?: string;
}

export interface QuickActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: QuickActionMode;
  prefill?: QuickActionPrefill | null;
}

const MODES: { id: QuickActionMode; label: string; icon: string }[] = [
  { id: 'GASTO', label: 'Gasto', icon: 'arrow_upward' },
  { id: 'INGRESO', label: 'Ingreso', icon: 'arrow_downward' },
  { id: 'TRANSFER', label: 'Transfer.', icon: 'swap_horiz' },
  { id: 'TICKET', label: 'Ticket IA', icon: 'document_scanner' },
];

export function QuickActionSheet({
  open,
  onOpenChange,
  initialMode = 'GASTO',
  prefill,
}: QuickActionSheetProps) {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();

  const [mode, setMode] = useState<QuickActionMode>(initialMode);

  // Estado formulario Gasto / Ingreso
  const [amountInput, setAmountInput] = useState('');
  const [concept, setConcept] = useState('');
  const [accountId, setAccountId] = useState('');
  const [category, setCategory] = useState('OTROS');
  const [date, setDate] = useState(todayIsoDate);

  // Estado formulario Transferencia
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferConcept, setTransferConcept] = useState('');
  const [transferDate, setTransferDate] = useState(todayIsoDate);

  // Estado Ticket IA
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [ticketNote, setTicketNote] = useState('');
  const [extraction, setExtraction] = useState<AiDocumentExtraction | null>(null);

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

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data?.categories ?? [];

  // Registro exprés: movimientos recientes para sugerir conceptos y repetir
  const recentQuery = useQuery({
    queryKey: ['transactions', 'recent-quick'],
    queryFn: ({ signal }) => transactionsApi.list({ page: 0, size: 40 }, signal),
    enabled: open,
  });
  const recentTxs = (recentQuery.data?.content ?? []).filter((t) => !t.transferGroupId);
  const lastTx = recentTxs.find((t) => t.type === (mode === 'INGRESO' ? 'INGRESO' : 'GASTO'));
  const frequentConcepts = (() => {
    const type = mode === 'INGRESO' ? 'INGRESO' : 'GASTO';
    const counts = new Map<string, { concept: string; category: string; accountId: string | null; count: number }>();
    for (const t of recentTxs) {
      if (t.type !== type) continue;
      const key = t.concept.trim().toLowerCase();
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { concept: t.concept, category: t.category, accountId: t.accountId, count: 1 });
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  })();

  const applyFrequent = (item: { concept: string; category: string; accountId: string | null }) => {
    setConcept(item.concept);
    setCategory(item.category);
    if (item.accountId && accounts.some((a) => a.id === item.accountId)) {
      setAccountId(item.accountId);
    }
  };

  const repeatLast = () => {
    if (!lastTx) return;
    setAmountInput(String(lastTx.amount).replace('.', ','));
    applyFrequent(lastTx);
  };

  // Al escribir un concepto conocido, la categoría se sugiere sola
  const handleConceptChange = (value: string) => {
    setConcept(value);
    const key = value.trim().toLowerCase();
    if (key.length < 3) return;
    const match = recentTxs.find(
      (t) => t.type === (mode === 'INGRESO' ? 'INGRESO' : 'GASTO') &&
        t.concept.trim().toLowerCase().startsWith(key),
    );
    if (match) setCategory(match.category);
  };

  // Sincronizar modo inicial o precarga cuando se abre el sheet
  useEffect(() => {
    if (!open) {
      return;
    }
    if (prefill) {
      if (prefill.mode) setMode(prefill.mode);
      if (prefill.concept !== undefined) setConcept(prefill.concept);
      if (prefill.amount !== undefined) setAmountInput(prefill.amount);
      if (prefill.category !== undefined) setCategory(prefill.category);
      if (prefill.date !== undefined) setDate(prefill.date);
      if (prefill.accountId !== undefined) setAccountId(prefill.accountId);
    } else {
      setMode(initialMode);
    }
  }, [open, initialMode, prefill]);

  // Seleccionar cuenta por defecto al cargar cuentas
  useEffect(() => {
    if (accounts.length === 0) {
      return;
    }
    if (!accountId || !accounts.some((a) => a.id === accountId)) {
      const lastUsed = localStorage.getItem('lamna:lastAccountId');
      setAccountId(
        lastUsed && accounts.some((a) => a.id === lastUsed) ? lastUsed : accounts[0].id,
      );
    }
    if (!sourceAccountId || !accounts.some((a) => a.id === sourceAccountId)) {
      setSourceAccountId(accounts[0].id);
    }
    if (
      accounts.length >= 2 &&
      (!targetAccountId ||
        targetAccountId === sourceAccountId ||
        !accounts.some((a) => a.id === targetAccountId))
    ) {
      const alt = accounts.find((a) => a.id !== (sourceAccountId || accounts[0].id));
      if (alt) {
        setTargetAccountId(alt.id);
      }
    }
  }, [accounts, accountId, sourceAccountId, targetAccountId]);

  const resetForms = () => {
    setAmountInput('');
    setConcept('');
    setCategory('OTROS');
    setDate(todayIsoDate());
    setTransferAmount('');
    setTransferConcept('');
    setTransferDate(todayIsoDate());
    setSelectedFile(null);
    setTicketNote('');
    setExtraction(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Crear categoría sin salir del selector
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#6D28D9');
  const [newCategoryIcon, setNewCategoryIcon] = useState('shopping_cart');
  const availableIcons = categoriesQuery.data?.availableIcons ?? [];

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      categoriesApi.create({
        name: newCategoryName.trim(),
        icon: newCategoryIcon,
        colorHex: newCategoryColor,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      setCategory(created.key);
      setShowNewCategory(false);
      setNewCategoryName('');
      toast.success(`Categoría "${created.name}" creada y seleccionada`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo crear la categoría');
    },
  });

  const categorizeMutation = useMutation({
    mutationFn: () =>
      aiApi.categorize({
        concept: concept.trim(),
        type: mode === 'INGRESO' ? 'INGRESO' : 'GASTO',
      }),
    onSuccess: (res) => {
      setCategory(res.category);
      const matched = categories.find((c) => c.key === res.category);
      const pct = Math.round(res.confidence * 100);
      toast.success(`Categoría sugerida: ${matched?.name ?? res.category} (${pct}%)`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo categorizar con IA');
    },
  });

  const buildTxPayload = () => ({
    accountId,
    concept: concept.trim(),
    amount: parseDecimalAmount(amountInput),
    type: (mode === 'INGRESO' ? 'INGRESO' : 'GASTO') as 'INGRESO' | 'GASTO',
    category,
    date: date || todayIsoDate(),
  });

  const queueOffline = () => {
    enqueueOfflineTransaction(buildTxPayload());
    localStorage.setItem('lamna:lastAccountId', accountId);
    toast('Sin conexión: guardado en el dispositivo, se enviará solo al volver la red', {
      icon: '☁️',
    });
    resetForms();
    onOpenChange(false);
  };

  const createTxMutation = useMutation({
    mutationFn: () => transactionsApi.create(buildTxPayload()),
    onSuccess: async () => {
      localStorage.setItem('lamna:lastAccountId', accountId);
      await invalidateFinancialQueries(queryClient);
      toast.success(mode === 'INGRESO' ? 'Ingreso guardado correctamente' : 'Gasto guardado correctamente');
      resetForms();
      onOpenChange(false);
    },
    onError: (err) => {
      // Fallo de red (no error del servidor): a la cola sin conexión
      if (!(err instanceof ApiError)) {
        queueOffline();
        return;
      }
      toast.error(err.message);
    },
  });

  const createTransferMutation = useMutation({
    mutationFn: () => {
      const amount = parseDecimalAmount(transferAmount);
      return transactionsApi.createTransfer({
        sourceAccountId,
        targetAccountId,
        amount,
        concept: transferConcept.trim() || undefined,
        date: transferDate || todayIsoDate(),
      });
    },
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success('Transferencia realizada correctamente');
      resetForms();
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo realizar la transferencia');
    },
  });

  const analyzeDocMutation = useMutation({
    mutationFn: (file: File) =>
      aiApi.analyzeDocument({
        file,
        note: ticketNote.trim() || undefined,
      }),
    onSuccess: (res) => {
      setExtraction(res.extraction);
      if (res.extraction.financialDocument) {
        toast.success('Ticket analizado con Gemini');
      } else {
        toast('El archivo no parece un ticket o factura');
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo analizar el documento');
    },
  });

  const handleSubmitTransaction = (event: FormEvent) => {
    event.preventDefault();
    const parsedAmount = parseDecimalAmount(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Introduce un importe mayor que 0');
      return;
    }
    if (!concept.trim()) {
      toast.error('Escribe un concepto para el movimiento');
      return;
    }
    if (!accountId) {
      toast.error('Selecciona una cuenta bancaria');
      return;
    }
    if (!navigator.onLine) {
      queueOffline();
      return;
    }
    createTxMutation.mutate();
  };

  const handleSubmitTransfer = (event: FormEvent) => {
    event.preventDefault();
    const parsedAmount = parseDecimalAmount(transferAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Introduce un importe válido para transferir');
      return;
    }
    if (!sourceAccountId || !targetAccountId) {
      toast.error('Selecciona cuenta de origen y destino');
      return;
    }
    if (sourceAccountId === targetAccountId) {
      toast.error('La cuenta origen y destino deben ser distintas');
      return;
    }
    createTransferMutation.mutate();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setExtraction(null);
  };

  const handleApplyExtraction = () => {
    if (!extraction || !extraction.financialDocument) {
      return;
    }
    const targetMode: QuickActionMode = extraction.type === 'INGRESO' ? 'INGRESO' : 'GASTO';
    setMode(targetMode);
    if (extraction.amount !== null && extraction.amount > 0) {
      setAmountInput(String(extraction.amount).replace('.', ','));
    }
    if (extraction.concept) {
      setConcept(extraction.concept);
    }
    if (extraction.category) {
      setCategory(extraction.category);
    }
    if (extraction.detectedDate) {
      setDate(extraction.detectedDate);
    }
    toast('Datos precargados. Elige cuenta y pulsa Guardar.');
  };

  const handleSelectSource = (id: string) => {
    setSourceAccountId(id);
    if (id === targetAccountId) {
      const other = accounts.find((a) => a.id !== id);
      setTargetAccountId(other?.id ?? '');
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
          {/* Tirador ergonómico */}
          <div className="flex shrink-0 justify-center pt-3 pb-1.5">
            <div className="h-1 w-10 rounded-full bg-text-muted/35" />
          </div>

          {/* Cabecera fija con selector segmentado de 4 modos */}
          <div className="flex shrink-0 flex-col gap-3 px-5 pt-1 pb-3">
            <div className="flex items-center justify-between">
              <Drawer.Title className="text-lg font-bold tracking-tight text-text-primary">
                Acción rápida
              </Drawer.Title>
              <Drawer.Description className="sr-only">
                Registra un gasto, ingreso, transferencia o escanea un ticket con IA
              </Drawer.Description>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Cerrar panel"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-text-primary"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Tipo de operación"
              className="grid grid-cols-4 gap-1 rounded-full bg-surface-container-high p-1"
            >
              {MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(m.id)}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <Icon name={m.icon} filled={active} size={15} />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cuerpo scrollable */}
          <div className="flex-1 overflow-y-auto px-5 pb-6">
            {/* MODOS GASTO / INGRESO */}
            {(mode === 'GASTO' || mode === 'INGRESO') && (
              <form onSubmit={handleSubmitTransaction} className="flex flex-col gap-5 pt-1">
                {/* Importe grande centrado */}
                <div className="flex flex-col items-center rounded-[24px] bg-surface-container-high px-4 py-5">
                  <label
                    htmlFor="qa-amount"
                    className="text-xs font-semibold uppercase tracking-wider text-text-muted"
                  >
                    {mode === 'INGRESO' ? 'Importe del ingreso' : 'Importe del gasto'}
                  </label>
                  <div className="mt-2 flex items-baseline justify-center gap-1.5">
                    <input
                      id="qa-amount"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0,00"
                      value={amountInput}
                      autoFocus
                      onChange={(e) => setAmountInput(e.target.value)}
                      className={`w-44 bg-transparent text-center text-4xl font-bold tracking-tight tabular-nums outline-none placeholder:text-text-muted/45 ${
                        mode === 'INGRESO' ? 'text-primary' : 'text-text-primary'
                      }`}
                    />
                    <span className="text-2xl font-bold text-text-muted">€</span>
                  </div>
                </div>

                {/* Concepto + botón sugerir categoría IA */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="qa-concept" className="px-1 text-xs font-semibold text-text-muted">
                    Concepto
                  </label>
                  <div className="flex items-center gap-2 rounded-full bg-surface-container-high py-1.5 pr-1.5 pl-4 focus-within:bg-surface-container-highest">
                    <input
                      id="qa-concept"
                      type="text"
                      maxLength={255}
                      placeholder={
                        mode === 'INGRESO'
                          ? 'Ej. Nómina mensual, devolución…'
                          : 'Ej. Mercadona, gasolina, cena…'
                      }
                      value={concept}
                      onChange={(e) => handleConceptChange(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-text-primary outline-none placeholder:text-text-muted"
                    />
                    <button
                      type="button"
                      onClick={() => categorizeMutation.mutate()}
                      disabled={!concept.trim() || categorizeMutation.isPending}
                      title="Sugerir categoría con IA"
                      aria-label="Sugerir categoría automáticamente con IA"
                      className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-primary-container px-3.5 text-xs font-semibold text-on-primary-container transition-opacity hover:opacity-90 disabled:opacity-45"
                    >
                      <Icon
                        name="auto_awesome"
                        filled
                        size={17}
                        className={categorizeMutation.isPending ? 'animate-spin' : ''}
                      />
                      <span className="hidden sm:inline">IA</span>
                    </button>
                  </div>
                </div>

                {/* Registro exprés: frecuentes y repetir último */}
                {(frequentConcepts.length > 0 || lastTx) && (
                  <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5">
                    {lastTx && (
                      <button
                        type="button"
                        onClick={repeatLast}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-accent-container px-3.5 py-2 text-xs font-semibold text-on-accent-container transition-opacity hover:opacity-90"
                      >
                        <Icon name="replay" size={15} />
                        <span>
                          Repetir último · {formatCurrency(lastTx.amount, hideBalances)}
                        </span>
                      </button>
                    )}
                    {frequentConcepts.map((item) => (
                      <button
                        key={item.concept}
                        type="button"
                        onClick={() => applyFrequent(item)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
                      >
                        <Icon name="bolt" filled size={14} className="text-accent" />
                        <span>{item.concept}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Selector horizontal de Cuenta bancaria */}
                <div className="flex flex-col gap-2">
                  <span className="px-1 text-xs font-semibold text-text-muted">Cuenta bancaria</span>
                  {accounts.length === 0 ? (
                    <Link
                      to="/accounts"
                      onClick={() => onOpenChange(false)}
                      className="flex items-center justify-between rounded-[20px] bg-surface-container-high px-4 py-3.5 text-sm font-semibold text-primary"
                    >
                      <span>Primero añade una cuenta bancaria</span>
                      <Icon name="arrow_forward" size={18} />
                    </Link>
                  ) : (
                    <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 py-0.5">
                      {accounts.map((acc) => {
                        const selected = acc.id === accountId;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => setAccountId(acc.id)}
                            className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[18px] px-3 py-2.5 text-left transition-colors ${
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
                  )}
                </div>

                {/* Selector horizontal de Categorías */}
                <div className="flex flex-col gap-2">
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
                    <button
                      type="button"
                      onClick={() => setShowNewCategory((v) => !v)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-dashed px-3.5 py-2 text-xs font-semibold transition-colors ${
                        showNewCategory
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : 'border-text-muted/40 text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <Icon name="add" size={15} />
                      <span>Nueva</span>
                    </button>
                  </div>

                  {showNewCategory && (
                    <div className="flex flex-col gap-3 rounded-[20px] bg-surface-container-high p-4">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: newCategoryColor }}
                        >
                          <Icon name={newCategoryIcon} filled size={20} />
                        </span>
                        <input
                          type="text"
                          maxLength={60}
                          autoFocus
                          placeholder="Nombre de la categoría…"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          className="min-w-0 flex-1 rounded-full bg-surface-container px-4 py-2.5 text-base text-text-primary outline-none placeholder:text-text-muted"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {['#6D28D9', '#38BDF8', '#2DD4BF', '#A78BFA', '#34D399', '#F472B6', '#FBBF24', '#FB7185'].map(
                          (color) => (
                            <button
                              key={color}
                              type="button"
                              aria-label={`Color ${color}`}
                              onClick={() => setNewCategoryColor(color)}
                              className={`h-8 w-8 cursor-pointer rounded-full transition-transform ${
                                newCategoryColor === color ? 'scale-110 ring-2 ring-text-primary/60 ring-offset-2 ring-offset-surface-container-high' : ''
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ),
                        )}
                      </div>
                      {availableIcons.length > 0 && (
                        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5">
                          {availableIcons.map((iconName) => (
                            <button
                              key={iconName}
                              type="button"
                              aria-label={`Icono ${iconName}`}
                              onClick={() => setNewCategoryIcon(iconName)}
                              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                                newCategoryIcon === iconName
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-surface-container text-text-muted hover:text-text-primary'
                              }`}
                            >
                              <Icon name={iconName} filled={newCategoryIcon === iconName} size={19} />
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                        onClick={() => createCategoryMutation.mutate()}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
                      >
                        <Icon name="add" size={18} />
                        <span>
                          {createCategoryMutation.isPending ? 'Creando…' : 'Crear y seleccionar'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Selector de Fecha */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="qa-date" className="px-1 text-xs font-semibold text-text-muted">
                    Fecha
                  </label>
                  <div className="flex items-center gap-2">
                    {[
                      { label: 'Hoy', value: todayIsoDate() },
                      {
                        label: 'Ayer',
                        value: (() => {
                          const d = new Date();
                          d.setDate(d.getDate() - 1);
                          return d.toISOString().slice(0, 10);
                        })(),
                      },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setDate(chip.value)}
                        className={`cursor-pointer rounded-full px-4 py-2.5 text-xs font-semibold transition-colors ${
                          date === chip.value
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                    <input
                      id="qa-date"
                      type="date"
                      max={todayIsoDate()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="min-w-0 flex-1 rounded-full bg-surface-container-high px-4 py-2.5 text-base text-text-primary outline-none focus:bg-surface-container-highest"
                    />
                  </div>
                </div>

                {/* Botón Guardar */}
                <button
                  type="submit"
                  disabled={createTxMutation.isPending || accounts.length === 0}
                  className="inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-55"
                >
                  <Icon name="check" size={20} />
                  <span>
                    {createTxMutation.isPending
                      ? 'Guardando…'
                      : mode === 'INGRESO'
                        ? 'Guardar ingreso'
                        : 'Guardar gasto'}
                  </span>
                </button>
              </form>
            )}

            {/* MODO TRANSFERENCIA */}
            {mode === 'TRANSFER' && (
              <form onSubmit={handleSubmitTransfer} className="flex flex-col gap-5 pt-1">
                {accounts.length < 2 ? (
                  <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container-high p-6 text-center">
                    <Icon name="swap_horiz" size={32} className="text-primary" />
                    <p className="text-sm font-semibold">Necesitas al menos 2 cuentas</p>
                    <p className="text-xs text-text-muted">
                      Crea o únete a una segunda cuenta bancaria para realizar transferencias internas.
                    </p>
                    <Link
                      to="/accounts"
                      onClick={() => onOpenChange(false)}
                      className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary"
                    >
                      Ir a Cuentas
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col items-center rounded-[24px] bg-surface-container-high px-4 py-5">
                      <label
                        htmlFor="qa-transfer-amount"
                        className="text-xs font-semibold uppercase tracking-wider text-text-muted"
                      >
                        Importe a transferir
                      </label>
                      <div className="mt-2 flex items-baseline justify-center gap-1.5">
                        <input
                          id="qa-transfer-amount"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0,00"
                          value={transferAmount}
                          onChange={(e) => setTransferAmount(e.target.value)}
                          className="w-44 bg-transparent text-center text-4xl font-bold tracking-tight tabular-nums text-text-primary outline-none placeholder:text-text-muted/45"
                        />
                        <span className="text-2xl font-bold text-text-muted">€</span>
                      </div>
                    </div>

                    {/* Cuenta origen */}
                    <div className="flex flex-col gap-2">
                      <span className="px-1 text-xs font-semibold text-text-muted">Desde (origen)</span>
                      <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 py-0.5">
                        {accounts.map((acc) => {
                          const selected = acc.id === sourceAccountId;
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => handleSelectSource(acc.id)}
                              className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[18px] px-3 py-2.5 text-left transition-colors ${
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

                    {/* Cuenta destino */}
                    <div className="flex flex-col gap-2">
                      <span className="px-1 text-xs font-semibold text-text-muted">Hacia (destino)</span>
                      <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 py-0.5">
                        {accounts.map((acc) => {
                          const disabled = acc.id === sourceAccountId;
                          const selected = acc.id === targetAccountId && !disabled;
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              disabled={disabled}
                              onClick={() => setTargetAccountId(acc.id)}
                              className={`flex shrink-0 items-center gap-2.5 rounded-[18px] px-3 py-2.5 text-left transition-colors ${
                                disabled
                                  ? 'cursor-not-allowed bg-surface-container-high/50 opacity-40'
                                  : selected
                                    ? 'cursor-pointer bg-primary-container text-on-primary-container'
                                    : 'cursor-pointer bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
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

                    {/* Concepto opcional + fecha */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="qa-transfer-concept"
                          className="px-1 text-xs font-semibold text-text-muted"
                        >
                          Nota (opcional)
                        </label>
                        <input
                          id="qa-transfer-concept"
                          type="text"
                          maxLength={180}
                          placeholder="Ej. Aporte ahorro"
                          value={transferConcept}
                          onChange={(e) => setTransferConcept(e.target.value)}
                          className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="qa-transfer-date"
                          className="px-1 text-xs font-semibold text-text-muted"
                        >
                          Fecha
                        </label>
                        <input
                          id="qa-transfer-date"
                          type="date"
                          max={todayIsoDate()}
                          value={transferDate}
                          onChange={(e) => setTransferDate(e.target.value)}
                          className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none focus:bg-surface-container-highest"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={createTransferMutation.isPending}
                      className="inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-55"
                    >
                      <Icon name="swap_horiz" size={20} />
                      <span>
                        {createTransferMutation.isPending ? 'Transfiriendo…' : 'Confirmar transferencia'}
                      </span>
                    </button>
                  </>
                )}
              </form>
            )}

            {/* MODO TICKET IA */}
            {mode === 'TICKET' && (
              <div className="flex flex-col gap-4 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer flex-col items-center gap-3 rounded-[24px] bg-surface-container-high px-5 py-7 text-center transition-colors hover:bg-surface-container-highest"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Icon name={selectedFile ? 'description' : 'add_a_photo'} filled size={28} />
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-text-primary">
                      {selectedFile ? selectedFile.name : 'Sube una foto o PDF del ticket'}
                    </p>
                    <p className="text-xs text-text-muted">
                      {selectedFile
                        ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB · Pulsa para cambiar`
                        : 'JPG, PNG, WEBP o PDF (máx. 10 MB)'}
                    </p>
                  </div>
                </button>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="qa-ticket-note" className="px-1 text-xs font-semibold text-text-muted">
                    Nota adicional (opcional)
                  </label>
                  <input
                    id="qa-ticket-note"
                    type="text"
                    maxLength={200}
                    placeholder="Ej. Cena con amigos, factura luz…"
                    value={ticketNote}
                    onChange={(e) => setTicketNote(e.target.value)}
                    className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
                  />
                </div>

                <button
                  type="button"
                  disabled={!selectedFile || analyzeDocMutation.isPending}
                  onClick={() => selectedFile && analyzeDocMutation.mutate(selectedFile)}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
                >
                  <Icon
                    name="auto_awesome"
                    filled
                    size={20}
                    className={analyzeDocMutation.isPending ? 'animate-spin' : ''}
                  />
                  <span>
                    {analyzeDocMutation.isPending ? 'Analizando con Gemini…' : 'Analizar ticket con IA'}
                  </span>
                </button>

                {extraction && (
                  <div className="flex flex-col gap-3 rounded-[24px] bg-surface-container-high p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <Icon
                          name={extraction.financialDocument ? 'check_circle' : 'info'}
                          filled
                          size={20}
                          className={extraction.financialDocument ? 'text-primary' : 'text-danger'}
                        />
                        {extraction.financialDocument
                          ? 'Movimiento detectado'
                          : 'No parece un documento financiero'}
                      </span>
                      {extraction.financialDocument && (
                        <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary-container tabular-nums">
                          {Math.round(extraction.confidence * 100)}% conf.
                        </span>
                      )}
                    </div>

                    {extraction.financialDocument ? (
                      <>
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="rounded-2xl bg-surface-container p-3">
                            <span className="block text-text-muted">Concepto</span>
                            <span className="mt-0.5 block font-semibold text-text-primary">
                              {extraction.concept ?? '—'}
                            </span>
                          </div>
                          <div className="rounded-2xl bg-surface-container p-3">
                            <span className="block text-text-muted">Importe</span>
                            <span className="mt-0.5 block font-bold tabular-nums text-text-primary">
                              {extraction.amount !== null
                                ? formatCurrency(extraction.amount, false)
                                : '—'}
                            </span>
                          </div>
                          <div className="rounded-2xl bg-surface-container p-3">
                            <span className="block text-text-muted">Categoría</span>
                            <span className="mt-0.5 block font-semibold text-text-primary">
                              {extraction.category ?? 'OTROS'}
                            </span>
                          </div>
                          <div className="rounded-2xl bg-surface-container p-3">
                            <span className="block text-text-muted">Fecha</span>
                            <span className="mt-0.5 block font-semibold tabular-nums text-text-primary">
                              {extraction.detectedDate ?? todayIsoDate()}
                            </span>
                          </div>
                        </div>

                        {extraction.reason && (
                          <p className="text-xs leading-relaxed text-text-muted">{extraction.reason}</p>
                        )}

                        <button
                          type="button"
                          onClick={handleApplyExtraction}
                          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary-container px-5 text-sm font-semibold text-on-primary-container transition-opacity hover:opacity-90"
                        >
                          <Icon name="edit_note" size={20} />
                          <span>Revisar y guardar movimiento</span>
                        </button>
                      </>
                    ) : (
                      <p className="text-xs leading-relaxed text-text-muted">
                        {extraction.reason ?? 'Sube una imagen o PDF legible de un ticket, recibo o factura.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
