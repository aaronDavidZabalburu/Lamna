import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

/**
 * Botón del kit visual v3: variantes con class-variance-authority y
 * micro-interacción de pulsación con Motion. Intuitivo pero con entidad:
 * sombra suave, degradado en la variante principal y respuesta táctil.
 */
const buttonVariants = cva(
  [
    'inline-flex cursor-pointer items-center justify-center gap-2 font-semibold',
    'transition-[background-color,box-shadow,opacity] duration-200',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
    'disabled:pointer-events-none disabled:opacity-50',
    'select-none whitespace-nowrap',
  ],
  {
    variants: {
      variant: {
        primary: [
          'bg-gradient-to-br from-primary to-primary/85 text-on-primary',
          'shadow-[0_8px_20px_-8px_var(--primary)] hover:shadow-[0_10px_24px_-8px_var(--primary)]',
        ],
        tonal:
          'bg-primary-container text-on-primary-container hover:bg-primary-container/80',
        surface:
          'bg-surface-container text-text-primary shadow-card hover:bg-surface-container-high',
        outline:
          'border border-surface-container-highest bg-transparent text-text-primary hover:bg-surface-container-high',
        ghost: 'bg-transparent text-text-muted hover:bg-surface-container-high hover:text-text-primary',
        danger:
          'bg-gradient-to-br from-danger to-danger/85 text-on-danger shadow-[0_8px_20px_-8px_var(--danger)]',
      },
      size: {
        sm: 'h-9 rounded-full px-4 text-xs',
        md: 'h-11 rounded-full px-5 text-sm',
        lg: 'h-13 rounded-full px-7 text-base',
        icon: 'h-10 w-10 rounded-full',
        'icon-sm': 'h-8 w-8 rounded-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Desactiva la micro-interacción de pulsación (p. ej. en listas largas). */
  sinAnimacion?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, sinAnimacion = false, type = 'button', ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (sinAnimacion) {
      return <button ref={ref} type={type} className={classes} {...props} />;
    }

    return (
      <motion.button
        ref={ref}
        type={type}
        className={classes}
        whileTap={{ scale: 0.96 }}
        whileHover={{ y: -1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        {...(props as Record<string, unknown>)}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
