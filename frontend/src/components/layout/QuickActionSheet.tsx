import { useNavigate } from 'react-router-dom';
import { Drawer } from 'vaul';
import { Icon } from '@/components/ui/Icon';

export interface QuickActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface QuickActionItem {
  id: string;
  label: string;
  description: string;
  icon: string;
  to: string;
  tone: 'primary' | 'danger' | 'neutral';
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'expense',
    label: 'Registrar gasto',
    description: 'Añade un pago con categorización inteligente',
    icon: 'arrow_upward',
    to: '/transactions?action=new&type=GASTO',
    tone: 'danger',
  },
  {
    id: 'income',
    label: 'Registrar ingreso',
    description: 'Nómina, devoluciones o cobros en tu cuenta',
    icon: 'arrow_downward',
    to: '/transactions?action=new&type=INGRESO',
    tone: 'primary',
  },
  {
    id: 'transfer',
    label: 'Transferencia entre cuentas',
    description: 'Mueve saldo entre tus cuentas o cuentas conjuntas',
    icon: 'swap_horiz',
    to: '/transactions?action=transfer',
    tone: 'neutral',
  },
  {
    id: 'scan',
    label: 'Escanear ticket con IA',
    description: 'Extrae importe, fecha y categoría desde foto o PDF',
    icon: 'document_scanner',
    to: '/ai?action=scan',
    tone: 'primary',
  },
  {
    id: 'account',
    label: 'Añadir o unir cuenta bancaria',
    description: 'Elige entre 38 entidades de España y banca online',
    icon: 'account_balance',
    to: '/accounts?action=new',
    tone: 'neutral',
  },
];

const TONE_STYLES: Record<QuickActionItem['tone'], string> = {
  primary: 'bg-primary-container text-on-primary-container',
  danger: 'bg-danger-container text-on-danger-container',
  neutral: 'bg-surface-container-highest text-text-primary',
};

export function QuickActionSheet({ open, onOpenChange }: QuickActionSheetProps) {
  const navigate = useNavigate();

  const handleSelect = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-lg flex-col rounded-t-[28px] bg-surface-container outline-none pb-safe">
          {/* Tirador ergonómico M3 */}
          <div className="flex justify-center pt-3 pb-2">
            <div className="h-1 w-10 rounded-full bg-text-muted/35" />
          </div>

          <div className="flex items-center justify-between px-6 pt-1 pb-3">
            <div>
              <Drawer.Title className="text-lg font-bold tracking-tight text-text-primary">
                Acción rápida
              </Drawer.Title>
              <Drawer.Description className="mt-0.5 text-xs text-text-muted">
                Elige qué operación quieres registrar en Lamna.
              </Drawer.Description>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Cerrar panel de acción rápida"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-text-primary"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="flex flex-col gap-2 px-4 pb-6">
            {QUICK_ACTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.to)}
                className="flex w-full cursor-pointer items-center gap-3.5 rounded-[20px] bg-surface-container-high px-4 py-3.5 text-left transition-colors active:scale-[0.99] hover:bg-surface-container-highest"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${TONE_STYLES[item.tone]}`}
                >
                  <Icon name={item.icon} filled size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text-primary">{item.label}</p>
                  <p className="truncate text-xs text-text-muted">{item.description}</p>
                </div>
                <Icon name="chevron_right" size={20} className="text-text-muted" />
              </button>
            ))}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
