import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, goalsApi } from '@/api';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { usePrivacy } from '@/context/PrivacyContext';
import { formatCurrency, parseDecimalAmount } from '@/utils/formatters';

const GOAL_ICONS = ['savings', 'flight', 'directions_car', 'home', 'phone_iphone', 'school', 'favorite', 'sports_esports'];
const GOAL_COLORS = ['#6D28D9', '#38BDF8', '#2DD4BF', '#F472B6', '#FBBF24', '#34D399'];

/**
 * Metas de ahorro (v3, Bloque 4): objetivos con progreso en el inicio.
 * Aportar suma a lo apartado; es un marcador, no mueve dinero.
 */
export function GoalsCard() {
  const queryClient = useQueryClient();
  const { hideBalances } = usePrivacy();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [icon, setIcon] = useState(GOAL_ICONS[0]);
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [contributingId, setContributingId] = useState<string | null>(null);
  const [contributeInput, setContributeInput] = useState('');

  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: ({ signal }) => goalsApi.list(signal),
  });
  const goals = goalsQuery.data ?? [];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['goals'] });

  const createMutation = useMutation({
    mutationFn: () =>
      goalsApi.create({
        name: name.trim(),
        icon,
        colorHex: color,
        targetAmount: parseDecimalAmount(targetInput),
      }),
    onSuccess: async () => {
      await invalidate();
      toast.success('Meta creada. ¡A por ella!');
      setShowForm(false);
      setName('');
      setTargetInput('');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo crear la meta');
    },
  });

  const contributeMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      goalsApi.contribute(id, amount),
    onSuccess: async (goal) => {
      await invalidate();
      setContributingId(null);
      setContributeInput('');
      toast.success(
        goal.percentSaved >= 100
          ? `🎉 Meta "${goal.name}" conseguida`
          : `Aportado a "${goal.name}" · ${Math.round(goal.percentSaved)}%`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo aportar');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => goalsApi.remove(id),
    onSuccess: async () => {
      await invalidate();
      toast.success('Meta eliminada');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar');
    },
  });

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    const target = parseDecimalAmount(targetInput);
    if (!name.trim()) return toast.error('Ponle nombre a la meta');
    if (!Number.isFinite(target) || target <= 0) return toast.error('Introduce un objetivo mayor que 0');
    createMutation.mutate();
  };

  const handleContribute = (id: string) => {
    const amount = parseDecimalAmount(contributeInput);
    if (!Number.isFinite(amount) || amount === 0) {
      toast.error('Introduce un importe (negativo para retirar)');
      return;
    }
    contributeMutation.mutate({ id, amount });
  };

  if (goalsQuery.isPending) return null;

  return (
    <Card variant="tonal" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight">Metas de ahorro</h2>
          <p className="text-xs text-text-muted">
            {goals.length === 0 ? 'Un objetivo, un progreso, cero dramas' : `${goals.length} en marcha`}
          </p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
          <Icon name="flag" filled size={20} />
        </span>
      </div>

      {goals.length > 0 && (
        <div className="flex flex-col gap-4">
          {goals.map((goal) => {
            const done = goal.percentSaved >= 100;
            return (
              <div key={goal.id}>
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: goal.colorHex }}
                  >
                    <Icon name={done ? 'emoji_events' : goal.icon} filled size={21} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{goal.name}</p>
                    <p className="text-xs tabular-nums text-text-muted">
                      {formatCurrency(goal.savedAmount, hideBalances)} de{' '}
                      {formatCurrency(goal.targetAmount, hideBalances)}
                      {done
                        ? ' · conseguida 🎉'
                        : ` · faltan ${formatCurrency(goal.targetAmount - goal.savedAmount, hideBalances)}`}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-bold tabular-nums">
                    {Math.round(goal.percentSaved)}%
                  </span>
                  <button
                    type="button"
                    aria-label={`Aportar a ${goal.name}`}
                    onClick={() => {
                      setContributingId(contributingId === goal.id ? null : goal.id);
                      setContributeInput('');
                    }}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary-container text-on-primary-container transition-opacity hover:opacity-90"
                  >
                    <Icon name="add" size={18} />
                  </button>
                </div>
                <ProgressBar valor={goal.percentSaved} className="mt-2" />
                {contributingId === goal.id && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex flex-1 items-center gap-1 rounded-full bg-surface-container-high px-4 py-2.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        autoFocus
                        placeholder="Importe a apartar"
                        value={contributeInput}
                        onChange={(e) => setContributeInput(e.target.value)}
                        className="min-w-0 flex-1 bg-transparent text-base font-bold tabular-nums outline-none placeholder:text-text-muted"
                      />
                      <span className="font-bold text-text-muted">€</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleContribute(goal.id)}
                      disabled={contributeMutation.isPending}
                      className="h-11 shrink-0 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
                    >
                      Aportar
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar meta"
                      onClick={() => deleteMutation.mutate(goal.id)}
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-danger"
                    >
                      <Icon name="delete" size={19} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showForm ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-3 rounded-[20px] bg-surface-container-high p-4">
          <input
            type="text"
            maxLength={80}
            autoFocus
            placeholder="Nombre: viaje a Japón, coche, colchón…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-full bg-surface-container px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted"
          />
          <div className="flex items-center gap-1 rounded-full bg-surface-container px-4 py-3">
            <input
              type="text"
              inputMode="decimal"
              placeholder="Objetivo"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-base font-bold tabular-nums outline-none placeholder:text-text-muted"
            />
            <span className="font-bold text-text-muted">€</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {GOAL_ICONS.map((iconName) => (
              <button
                key={iconName}
                type="button"
                aria-label={`Icono ${iconName}`}
                onClick={() => setIcon(iconName)}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  icon === iconName
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-text-muted hover:text-text-primary'
                }`}
              >
                <Icon name={iconName} filled={icon === iconName} size={19} />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {GOAL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className={`h-8 w-8 cursor-pointer rounded-full transition-transform ${
                  color === c ? 'scale-110 ring-2 ring-text-primary/60 ring-offset-2 ring-offset-surface-container-high' : ''
                }`}
                style={{ backgroundColor: c }}
              />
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
              <Icon name="flag" size={18} />
              <span>{createMutation.isPending ? 'Creando…' : 'Crear meta'}</span>
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-surface-container-high text-sm font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
        >
          <Icon name="add" size={18} />
          <span>Nueva meta</span>
        </button>
      )}
    </Card>
  );
}
