import { forwardRef, type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

/**
 * Tarjeta del kit visual v3. Variantes:
 * - tonal: superficie MD3 con sombra suave y borde interior luminoso.
 * - elevated: más presencia (sombra profunda) para bloques destacados.
 * - hero: degradado esmeralda de marca con brillo, para la tarjeta principal.
 * - outline: borde fino sin relleno, para elementos secundarios.
 * Con `animada`, entra con un fundido y desplazamiento suave (Motion).
 */
const cardVariants = cva('relative overflow-hidden', {
  variants: {
    variant: {
      tonal:
        'bg-surface-container text-text-primary shadow-card ring-1 ring-white/40 dark:ring-white/5',
      elevated:
        'bg-surface-container text-text-primary shadow-card-elevated ring-1 ring-white/40 dark:ring-white/5',
      hero: 'hero-card text-on-primary shadow-hero',
      outline:
        'border border-surface-container-highest bg-transparent text-text-primary',
    },
    radius: {
      card: 'rounded-[24px]',
      sm: 'rounded-[20px]',
      lg: 'rounded-[28px]',
    },
    padding: {
      none: '',
      sm: 'p-4',
      md: 'p-5 sm:p-6',
      lg: 'p-6 sm:p-7',
    },
  },
  defaultVariants: {
    variant: 'tonal',
    radius: 'card',
    padding: 'md',
  },
});

export interface CardProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** Entrada animada con Motion (fundido + subida). */
  animada?: boolean;
  /** Retardo de la entrada en segundos, para escalonar tarjetas. */
  retardo?: number;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, radius, padding, animada = false, retardo = 0, ...props }, ref) => {
    const classes = cn(cardVariants({ variant, radius, padding }), className);

    if (!animada) {
      return <div ref={ref} className={classes} {...props} />;
    }

    return (
      <motion.div
        ref={ref}
        className={classes}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: retardo, ease: [0.22, 1, 0.36, 1] }}
        {...(props as Record<string, unknown>)}
      />
    );
  },
);
Card.displayName = 'Card';

export { cardVariants };
