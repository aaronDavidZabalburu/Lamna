import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '@/components/ui/Icon';

export interface BackExitDialogProps {
  open: boolean;
  isLoggingOut: boolean;
  onStay: () => void;
  onLeaveWithoutLogout: () => void;
  onLogout: () => void;
}

export function BackExitDialog({
  open,
  isLoggingOut,
  onStay,
  onLeaveWithoutLogout,
  onLogout,
}: BackExitDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoggingOut) {
        onStay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isLoggingOut, onStay]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="back-exit-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!isLoggingOut) {
                onStay();
              }
            }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Diálogo Material 3 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 flex w-full max-w-sm flex-col gap-5 rounded-[24px] bg-surface-container-high p-6 text-text-primary"
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Icon name="waving_hand" filled size={24} />
              </span>
              <h2 id="back-exit-title" className="text-xl font-bold tracking-tight">
                ¿Quieres salir de Lamna?
              </h2>
              <p className="text-sm leading-relaxed text-text-muted">
                Puedes volver a tu resumen, salir manteniendo tu sesión iniciada o cerrarla por completo.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onStay}
                disabled={isLoggingOut}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                <Icon name="check" size={18} />
                <span>Quedarme</span>
              </button>

              <button
                type="button"
                onClick={onLeaveWithoutLogout}
                disabled={isLoggingOut}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-surface-container-highest px-5 text-sm font-semibold text-text-primary transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <Icon name="exit_to_app" size={18} />
                <span>Salir sin cerrar sesión</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                disabled={isLoggingOut}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-sm font-semibold text-on-danger-container transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <Icon name="logout" size={18} />
                <span>{isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
