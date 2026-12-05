import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { ApiError, categoriesApi } from '@/api';
import { Icon } from '@/components/ui/Icon';
import { invalidateFinancialQueries } from '@/utils/queryInvalidation';

const COLOR_SWATCHES = [
  '#0F6D4F',
  '#38BDF8',
  '#818CF8',
  '#2DD4BF',
  '#A78BFA',
  '#34D399',
  '#F472B6',
  '#FBBF24',
  '#22D3EE',
  '#FB7185',
];

export interface CategoriesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CategoriesSheet({ open, onOpenChange }: CategoriesSheetProps) {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('shopping_cart');
  const [selectedColor, setSelectedColor] = useState(COLOR_SWATCHES[0]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => categoriesApi.list(signal),
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      categoriesApi.create({
        name: name.trim(),
        icon: selectedIcon,
        colorHex: selectedColor,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(`Categoría "${created.name}" creada`);
      setName('');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo crear la categoría');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoriesApi.remove(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        invalidateFinancialQueries(queryClient),
      ]);
      toast.success('Categoría eliminada (movimientos reasignados a Otros)');
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'No se pudo eliminar la categoría');
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Escribe un nombre para la categoría');
      return;
    }
    createMutation.mutate();
  };

  const categories = categoriesQuery.data?.categories ?? [];
  const availableIcons = categoriesQuery.data?.availableIcons ?? [];
  const customCategories = categories.filter((c) => !c.system);
  const systemCategories = categories.filter((c) => c.system);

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
              <Drawer.Title className="text-lg font-bold tracking-tight">
                Mis categorías
              </Drawer.Title>
              <Drawer.Description className="text-xs text-text-muted">
                Crea categorías personalizadas o consulta las categorías base
              </Drawer.Description>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Cerrar gestión de categorías"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6">
            {/* Formulario crear categoría */}
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-3.5 rounded-[24px] bg-surface-container-high p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Nueva categoría personalizada
              </p>

              <input
                type="text"
                maxLength={60}
                placeholder="Ej. Gimnasio, Mascotas, Viajes…"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-full bg-surface-container px-4 py-3 text-base text-text-primary outline-none placeholder:text-text-muted"
              />

              {/* Selector de color */}
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_SWATCHES.map((hex) => {
                  const selected = selectedColor === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSelectedColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`h-8 w-8 cursor-pointer rounded-full transition-transform ${
                        selected ? 'scale-110 ring-3 ring-text-primary ring-offset-2 ring-offset-surface-container-high' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>

              {/* Selector de icono */}
              {availableIcons.length > 0 && (
                <div className="grid max-h-36 grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-8">
                  {availableIcons.map((iconName) => {
                    const selected = selectedIcon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setSelectedIcon(iconName)}
                        aria-label={`Icono ${iconName}`}
                        className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl transition-colors ${
                          selected
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container text-text-muted hover:text-text-primary'
                        }`}
                      >
                        <Icon name={iconName} filled={selected} size={20} />
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="submit"
                disabled={createMutation.isPending || !name.trim()}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                <Icon name="add" size={18} />
                <span>{createMutation.isPending ? 'Creando…' : 'Crear categoría'}</span>
              </button>
            </form>

            {/* Categorías personalizadas */}
            <div className="flex flex-col gap-2">
              <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-text-muted">
                Personalizadas ({customCategories.length})
              </h3>
              {customCategories.length === 0 ? (
                <p className="rounded-[20px] bg-surface-container-high px-4 py-4 text-xs text-text-muted">
                  Aún no has creado ninguna categoría propia.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {customCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-3 rounded-[18px] bg-surface-container-high px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          style={{ color: cat.colorHex }}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container"
                        >
                          <Icon name={cat.icon} filled size={19} />
                        </span>
                        <span className="truncate text-sm font-semibold text-text-primary">
                          {cat.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(cat.id)}
                        aria-label={`Eliminar categoría ${cat.name}`}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-danger hover:bg-danger-container hover:text-on-danger-container"
                      >
                        <Icon name="delete" size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Categorías del sistema */}
            <div className="flex flex-col gap-2">
              <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-text-muted">
                Categorías base del sistema ({systemCategories.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {systemCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-semibold text-text-primary"
                  >
                    <span style={{ color: cat.colorHex }} className="inline-flex">
                      <Icon name={cat.icon} filled size={16} />
                    </span>
                    <span>{cat.name}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
