import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
  accountsApi,
  ApiError,
  banksApi,
  type AccountResponse,
  type AccountType,
} from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { BankPicker } from '@/components/bank/BankPicker';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, parseDecimalAmount } from '@/utils/formatters';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';

export function AccountsPage() {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();
  const [searchParams, setSearchParams] = useSearchParams();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<AccountResponse | null>(null);

  // Estado formulario crear cuenta
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<AccountType>('PERSONAL');
  const [newBalance, setNewBalance] = useState('0');
  const [newBankCode, setNewBankCode] = useState<string | null>(null);

  // Estado formulario editar cuenta
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<AccountType>('PERSONAL');
  const [editBalance, setEditBalance] = useState('');
  const [editBankCode, setEditBankCode] = useState<string | null>(null);
  const [confirmDanger, setConfirmDanger] = useState(false);

  // Estado unirse por código
  const [inviteCode, setInviteCode] = useState('');

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: ({ signal }) => accountsApi.list(signal),
  });

  const banksQuery = useQuery({
    queryKey: ['banks'],
    queryFn: ({ signal }) => banksApi.list(undefined, signal),
    staleTime: 30 * 60 * 1000,
  });

  // Abrir alta directa si llega con ?action=new desde Dashboard
  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Poblar campos de edición al seleccionar cuenta
  useEffect(() => {
    if (!selectedAccount) {
      return;
    }
    setEditName(selectedAccount.name);
    setEditType(selectedAccount.type);
    setEditBalance(String(selectedAccount.balance).replace('.', ','));
    setEditBankCode(selectedAccount.bankCode);
    setConfirmDanger(false);
  }, [selectedAccount]);

  const createMutation = useMutation({
    mutationFn: () =>
      accountsApi.create({
        name: newName.trim(),
        type: newType,
        balance: parseDecimalAmount(newBalance),
        bankCode: newBankCode,
      }),
    onSuccess: async (created) => {
      await invalidateFinancialQueries(queryClient);
      toast.success(`Cuenta "${created.name}" creada`);
      setNewName('');
      setNewType('PERSONAL');
      setNewBalance('0');
      setNewBankCode(null);
      setCreateOpen(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo crear la cuenta');
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!selectedAccount) {
        throw new Error('No hay cuenta seleccionada');
      }
      const parsedBalance = editBalance.trim() ? parseDecimalAmount(editBalance) : undefined;
      return accountsApi.update(selectedAccount.id, {
        name: editName.trim(),
        type: editType,
        balance: parsedBalance,
        bankCode: editBankCode,
      });
    },
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success('Cuenta actualizada correctamente');
      setSelectedAccount(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo actualizar la cuenta');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => accountsApi.remove(id),
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success('Cuenta eliminada');
      setSelectedAccount(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar la cuenta');
    },
  });

  const joinMutation = useMutation({
    mutationFn: () => accountsApi.join({ invitationCode: inviteCode.trim() }),
    onSuccess: async (joined) => {
      await invalidateFinancialQueries(queryClient);
      toast.success(`Te has unido a "${joined.name}"`);
      setInviteCode('');
      setJoinOpen(false);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Código de invitación no válido');
    },
  });

  const leaveMutation = useMutation({
    mutationFn: (id: string) => accountsApi.leave(id),
    onSuccess: async () => {
      await invalidateFinancialQueries(queryClient);
      toast.success('Has salido de la cuenta compartida');
      setSelectedAccount(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo salir de la cuenta');
    },
  });

  const handleCreateSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) {
      toast.error('Introduce un nombre para la cuenta');
      return;
    }
    const bal = parseDecimalAmount(newBalance);
    if (!Number.isFinite(bal) || bal < 0) {
      toast.error('El saldo inicial debe ser igual o mayor que 0');
      return;
    }
    createMutation.mutate();
  };

  const handleUpdateSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!editName.trim()) {
      toast.error('El nombre de la cuenta es obligatorio');
      return;
    }
    if (editBalance.trim()) {
      const bal = parseDecimalAmount(editBalance);
      if (!Number.isFinite(bal) || bal < 0) {
        toast.error('El saldo no puede ser negativo');
        return;
      }
    }
    updateMutation.mutate();
  };

  const handleJoinSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!inviteCode.trim()) {
      toast.error('Introduce el código de invitación');
      return;
    }
    joinMutation.mutate();
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Código ${code} copiado al portapapeles`);
    } catch {
      toast(`Código de invitación: ${code}`);
    }
  };

  const accounts = accountsQuery.data ?? [];
  const banks = banksQuery.data ?? [];
  const totalBalance = accounts.reduce((acc, item) => acc + item.balance, 0);

  return (
    <>
      <section className="flex flex-col gap-5">
        {/* Cabecera con 2 acciones claras */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Cuentas bancarias</h1>
            <p className="mt-0.5 text-xs text-text-muted sm:text-sm">
              {accounts.length} {accounts.length === 1 ? 'cuenta activa' : 'cuentas activas'} · Total:{' '}
              <strong className="font-semibold tabular-nums text-text-primary">
                {formatCurrency(totalBalance, hideBalances)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-surface-container px-4 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-container-high sm:text-sm"
            >
              <Icon name="group_add" size={18} className="text-primary" />
              <span>Unirse con código</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition-opacity hover:opacity-95 sm:text-sm"
            >
              <Icon name="add" size={18} />
              <span>Nueva cuenta</span>
            </button>
          </div>
        </header>

        {/* Estado de carga */}
        {accountsQuery.isPending && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 animate-pulse">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-32 rounded-[24px] bg-surface-container-high" />
            ))}
          </div>
        )}

        {/* Estado vacío */}
        {!accountsQuery.isPending && accounts.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-[24px] bg-surface-container px-6 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <Icon name="account_balance" filled size={28} />
            </span>
            <p className="text-base font-bold">Añade tu primera cuenta</p>
            <p className="max-w-xs text-xs text-text-muted">
              Selecciona tu banco entre nuestras 38 entidades de España, neobancos e inversión o únete a una cuenta conjunta.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-1 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary"
            >
              <Icon name="add" size={18} />
              <span>Nueva cuenta</span>
            </button>
          </div>
        )}

        {/* Lista de cuentas */}
        {accounts.length > 0 && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {accounts.map((acc) => {
              const isShared = acc.type === 'CONJUNTA' || acc.participants.length > 1;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedAccount(acc)}
                  className="flex w-full cursor-pointer flex-col justify-between gap-4 rounded-[24px] bg-surface-container p-5 text-left transition-colors hover:bg-surface-container-high active:scale-[0.995]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <BankLogo
                        bankCode={acc.bankCode}
                        brandColor={acc.bank?.brandColor}
                        bankName={acc.bank?.name ?? acc.name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-base font-bold text-text-primary">{acc.name}</p>
                        {acc.bank ? (
                          <p className="truncate text-xs text-text-muted">{acc.bank.name}</p>
                        ) : (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold text-primary">
                            <Icon name="add_circle" size={13} />
                            Asignar banco
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
                        {acc.type === 'CONJUNTA' ? 'Conjunta' : 'Personal'}
                      </span>
                      {isShared && acc.participants.length > 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary-container px-2 py-0.5 text-[10px] font-semibold text-on-primary-container">
                          <Icon name="group" size={12} />
                          {acc.participants.length}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <p className="text-2xl font-bold tracking-tight tabular-nums text-text-primary">
                      {formatCurrency(acc.balance, hideBalances)}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted">
                      <span>{acc.owner ? 'Gestionar' : 'Ver detalle'}</span>
                      <Icon name="chevron_right" size={16} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Sheet: Nueva cuenta */}
      <Drawer.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
            <div className="flex shrink-0 justify-center pt-3 pb-1.5">
              <div className="h-1 w-10 rounded-full bg-text-muted/35" />
            </div>

            <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3">
              <div>
                <Drawer.Title className="text-lg font-bold tracking-tight">Nueva cuenta</Drawer.Title>
                <Drawer.Description className="text-xs text-text-muted">
                  Asocia una entidad bancaria y define el saldo inicial
                </Drawer.Description>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Cerrar"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted hover:text-text-primary"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
              <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-container-high p-1">
                {(['PERSONAL', 'CONJUNTA'] as const).map((t) => {
                  const active = newType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewType(t)}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors ${
                        active ? 'bg-primary text-on-primary' : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <Icon name={t === 'CONJUNTA' ? 'group' : 'person'} size={16} />
                      <span>{t === 'CONJUNTA' ? 'Conjunta' : 'Personal'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="new-acc-name" className="px-1 text-xs font-semibold text-text-muted">
                    Nombre de la cuenta
                  </label>
                  <input
                    id="new-acc-name"
                    type="text"
                    maxLength={100}
                    placeholder="Ej. Nómina BBVA, Ahorro…"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="new-acc-balance" className="px-1 text-xs font-semibold text-text-muted">
                    Saldo inicial (€)
                  </label>
                  <input
                    id="new-acc-balance"
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={newBalance}
                    onChange={(e) => setNewBalance(e.target.value)}
                    className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base font-semibold tabular-nums text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-text-muted">Entidad bancaria</span>
                  {newBankCode && (
                    <button
                      type="button"
                      onClick={() => setNewBankCode(null)}
                      className="cursor-pointer text-xs font-semibold text-primary"
                    >
                      Quitar selección
                    </button>
                  )}
                </div>
                <BankPicker
                  banks={banks}
                  selectedCode={newBankCode}
                  onSelect={setNewBankCode}
                />
              </div>

              <button
                type="submit"
                disabled={createMutation.isPending}
                className="mt-1 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-55"
              >
                <Icon name="check" size={20} />
                <span>{createMutation.isPending ? 'Creando cuenta…' : 'Crear cuenta'}</span>
              </button>
            </form>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Bottom Sheet: Unirse con código */}
      <Drawer.Root open={joinOpen} onOpenChange={setJoinOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-md flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
            <div className="flex justify-center pt-3 pb-1.5">
              <div className="h-1 w-10 rounded-full bg-text-muted/35" />
            </div>

            <form onSubmit={handleJoinSubmit} className="flex flex-col gap-4 px-5 pt-2 pb-6">
              <div className="flex items-center justify-between">
                <div>
                  <Drawer.Title className="text-lg font-bold tracking-tight">
                    Unirse a una cuenta conjunta
                  </Drawer.Title>
                  <Drawer.Description className="text-xs text-text-muted">
                    Introduce el código LMN compartido por el titular
                  </Drawer.Description>
                </div>
                <button
                  type="button"
                  onClick={() => setJoinOpen(false)}
                  aria-label="Cerrar"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted"
                >
                  <Icon name="close" size={20} />
                </button>
              </div>

              <input
                type="text"
                maxLength={20}
                autoCapitalize="characters"
                placeholder="LMN-8F3K2P"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                className="w-full rounded-full bg-surface-container-high px-5 py-3.5 text-center text-lg font-bold tracking-widest text-text-primary uppercase outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-text-muted focus:bg-surface-container-highest"
              />

              <button
                type="submit"
                disabled={joinMutation.isPending}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary disabled:opacity-55"
              >
                <Icon name="group_add" size={20} />
                <span>{joinMutation.isPending ? 'Uniéndote…' : 'Unirme a la cuenta'}</span>
              </button>
            </form>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Bottom Sheet: Detalle / Gestión de cuenta seleccionada */}
      <Drawer.Root
        open={selectedAccount !== null}
        onOpenChange={(open) => !open && setSelectedAccount(null)}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
            <div className="flex shrink-0 justify-center pt-3 pb-1.5">
              <div className="h-1 w-10 rounded-full bg-text-muted/35" />
            </div>

            <div className="flex shrink-0 items-center justify-between px-5 pt-1 pb-3">
              <div>
                <Drawer.Title className="text-lg font-bold tracking-tight">
                  {selectedAccount?.owner ? 'Gestionar cuenta' : 'Cuenta compartida'}
                </Drawer.Title>
                <Drawer.Description className="text-xs text-text-muted">
                  {selectedAccount?.owner
                    ? 'Edita el nombre, saldo, entidad o código de invitación'
                    : `Propietario: ${selectedAccount?.ownerName ?? 'Titular'}`}
                </Drawer.Description>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
                aria-label="Cerrar"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {selectedAccount && (
              <div className="flex-1 overflow-y-auto px-5 pb-6">
                {selectedAccount.owner ? (
                  <form onSubmit={handleUpdateSubmit} className="flex flex-col gap-4 pt-1">
                    {/* Código de invitación si es conjunta */}
                    {selectedAccount.invitationCode && (
                      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-primary-container px-4 py-3 text-on-primary-container">
                        <div className="min-w-0">
                          <span className="block text-[11px] font-semibold opacity-80">
                            Código de invitación
                          </span>
                          <span className="font-mono text-base font-bold tracking-wider">
                            {selectedAccount.invitationCode}
                          </span>
                          {selectedAccount.participants.length > 0 && (
                            <p className="mt-0.5 truncate text-[11px] opacity-85">
                              Miembros: {selectedAccount.participants.join(', ')}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyCode(selectedAccount.invitationCode!)}
                          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary"
                        >
                          <Icon name="content_copy" size={16} />
                          <span>Copiar</span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-container-high p-1">
                      {(['PERSONAL', 'CONJUNTA'] as const).map((t) => {
                        const active = editType === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setEditType(t)}
                            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-primary text-on-primary'
                                : 'text-text-muted hover:text-text-primary'
                            }`}
                          >
                            <Icon name={t === 'CONJUNTA' ? 'group' : 'person'} size={16} />
                            <span>{t === 'CONJUNTA' ? 'Conjunta' : 'Personal'}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-acc-name" className="px-1 text-xs font-semibold text-text-muted">
                          Nombre
                        </label>
                        <input
                          id="edit-acc-name"
                          type="text"
                          maxLength={100}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base text-text-primary outline-none focus:bg-surface-container-highest"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="edit-acc-balance" className="px-1 text-xs font-semibold text-text-muted">
                          Saldo actual (€)
                        </label>
                        <input
                          id="edit-acc-balance"
                          type="text"
                          inputMode="decimal"
                          value={editBalance}
                          onChange={(e) => setEditBalance(e.target.value)}
                          className="w-full rounded-full bg-surface-container-high px-4 py-3 text-base font-semibold tabular-nums text-text-primary outline-none focus:bg-surface-container-highest"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-semibold text-text-muted">Entidad bancaria</span>
                        {editBankCode && (
                          <button
                            type="button"
                            onClick={() => setEditBankCode(null)}
                            className="cursor-pointer text-xs font-semibold text-primary"
                          >
                            Sin banco
                          </button>
                        )}
                      </div>
                      <BankPicker
                        banks={banks}
                        selectedCode={editBankCode}
                        onSelect={setEditBankCode}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-on-primary disabled:opacity-55"
                    >
                      <Icon name="check" size={20} />
                      <span>{updateMutation.isPending ? 'Guardando…' : 'Guardar cambios'}</span>
                    </button>

                    {!confirmDanger ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDanger(true)}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-xs font-semibold text-on-danger-container"
                      >
                        <Icon name="delete" size={18} />
                        <span>Eliminar cuenta</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2 rounded-[20px] bg-danger-container p-4 text-on-danger-container">
                        <p className="text-center text-xs font-semibold">
                          ¿Eliminar &ldquo;{selectedAccount.name}&rdquo; y todos sus movimientos asociados?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDanger(false)}
                            className="h-10 cursor-pointer rounded-full bg-surface-container text-xs font-semibold text-text-primary"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(selectedAccount.id)}
                            className="h-10 cursor-pointer rounded-full bg-danger text-xs font-semibold text-on-danger disabled:opacity-60"
                          >
                            {deleteMutation.isPending ? 'Eliminando…' : 'Sí, eliminar'}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                ) : (
                  /* Vista para miembro invitado (owner === false) */
                  <div className="flex flex-col gap-4 pt-2">
                    <div className="flex items-center gap-3.5 rounded-[24px] bg-surface-container-high p-5">
                      <BankLogo
                        bankCode={selectedAccount.bankCode}
                        brandColor={selectedAccount.bank?.brandColor}
                        bankName={selectedAccount.bank?.name ?? selectedAccount.name}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-lg font-bold">{selectedAccount.name}</p>
                        <p className="text-xs text-text-muted">
                          {selectedAccount.bank?.name ?? 'Cuenta compartida'}
                        </p>
                        <p className="mt-1 text-xl font-bold tabular-nums">
                          {formatCurrency(selectedAccount.balance, hideBalances)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[20px] bg-surface-container-high p-4 text-xs text-text-muted">
                      <p className="font-semibold text-text-primary">Participantes</p>
                      <p className="mt-1">{selectedAccount.participants.join(', ') || 'Miembros de la cuenta'}</p>
                    </div>

                    {!confirmDanger ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDanger(true)}
                        className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-sm font-semibold text-on-danger-container"
                      >
                        <Icon name="logout" size={20} />
                        <span>Salir de esta cuenta</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2 rounded-[20px] bg-danger-container p-4 text-on-danger-container">
                        <p className="text-center text-xs font-semibold">
                          ¿Quieres dejar de participar en &ldquo;{selectedAccount.name}&rdquo;?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDanger(false)}
                            className="h-10 cursor-pointer rounded-full bg-surface-container text-xs font-semibold text-text-primary"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={leaveMutation.isPending}
                            onClick={() => leaveMutation.mutate(selectedAccount.id)}
                            className="h-10 cursor-pointer rounded-full bg-danger text-xs font-semibold text-on-danger disabled:opacity-60"
                          >
                            {leaveMutation.isPending ? 'Saliendo…' : 'Sí, salir'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
