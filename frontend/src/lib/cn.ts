import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combina clases de Tailwind resolviendo conflictos (la última gana).
 * Base del kit de componentes de la v3.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
