import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

/**
 * Barra de progreso animada del kit visual v3, con degradado y brillo.
 * `valor` es un porcentaje 0-100 (se recorta a ese rango).
 */
export function ProgressBar({
  valor,
  tono = 'primary',
  className,
  etiqueta,
}: {
  valor: number;
  tono?: 'primary' | 'danger' | 'ambar';
  className?: string;
  etiqueta?: string;
}) {
  const pct = Math.max(0, Math.min(100, valor));
  const fill =
    tono === 'danger'
      ? 'bg-gradient-to-r from-danger/80 to-danger'
      : tono === 'ambar'
        ? 'bg-gradient-to-r from-amber-500/80 to-amber-500'
        : 'bg-gradient-to-r from-primary/80 to-primary';

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={etiqueta}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-surface-container-highest', className)}
    >
      <motion.div
        className={cn('h-full rounded-full', fill)}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
