import type { ReactNode } from 'react';
import { motion } from 'motion/react';

/**
 * Lenguaje de página oscuro premium (concepto B, como el inicio):
 * título y subtítulo sobre el fondo, acciones en píldora y, si la
 * página trae contenido de cabecera, una sola tarjeta protagonista
 * violeta. Sin cabecera a sangre ni hoja solapada.
 */
export function Pagina({ children }: { children: ReactNode }) {
  return <div className="-mx-4 -mt-4 sm:-mx-6 md:-mt-8">{children}</div>;
}

export function CabeceraPagina({
  titulo,
  subtitulo,
  acciones,
  children,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  acciones?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative px-4 pb-2 pt-6 sm:px-6 md:pt-10">
      <div className="relative mx-auto w-full max-w-5xl">
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{titulo}</h1>
            {subtitulo && (
              <p className="mt-1.5 text-sm font-medium text-text-muted">{subtitulo}</p>
            )}
          </div>
          {acciones && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{acciones}</div>}
        </motion.header>
        {children && (
          <div className="hero-card relative mt-6 overflow-hidden rounded-[28px] px-6 py-6 shadow-hero">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/30 blur-3xl"
            />
            <div className="relative">{children}</div>
          </div>
        )}
      </div>
    </section>
  );
}

export function HojaPagina({ children }: { children: ReactNode }) {
  return (
    <div className="relative px-4 pb-2 pt-5 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6">{children}</div>
    </div>
  );
}

/**
 * Botón píldora de cabecera: protagonista violeta o superficie secundaria.
 */
export function BotonCabecera({
  variante = 'cristal',
  onClick,
  children,
  ariaLabel,
}: {
  variante?: 'blanco' | 'cristal';
  onClick?: () => void;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      aria-label={ariaLabel}
      className={
        variante === 'blanco'
          ? 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-on-primary shadow-card-elevated'
          : 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-surface-container px-5 text-sm font-bold text-text-primary transition-colors hover:bg-surface-container-high'
      }
    >
      {children}
    </motion.button>
  );
}
