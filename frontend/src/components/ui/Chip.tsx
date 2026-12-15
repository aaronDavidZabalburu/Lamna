import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/**
 * Insignia/etiqueta del kit visual v3 (variaciones, estados, categorías).
 */
const chipVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums',
  {
    variants: {
      variant: {
        primary: 'bg-primary-container text-on-primary-container',
        danger: 'bg-danger-container text-on-danger-container',
        neutral: 'bg-surface-container-high text-text-muted',
        glass: 'bg-white/15 text-inherit backdrop-blur-sm',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface ChipProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof chipVariants> {}

export function Chip({ className, variant, ...props }: ChipProps) {
  return <span className={cn(chipVariants({ variant }), className)} {...props} />;
}

export { chipVariants };
