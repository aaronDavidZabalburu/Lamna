import type { ReactNode } from 'react';
import { motion } from 'motion/react';

/**
 * Lenguaje de página v3 (el del dashboard): cabecera oscura a sangre con
 * título protagonista y hoja inferior redondeada superpuesta donde vive
 * el contenido. Todas las pantallas comparten esta estructura.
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
    <section className="hero-card relative overflow-hidden px-4 pb-14 pt-6 sm:px-6 md:pt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-black/30 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-5xl">
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {titulo}
            </h1>
            {subtitulo && (
              <p className="mt-1.5 text-sm font-medium text-white/70">{subtitulo}</p>
            )}
          </div>
          {acciones && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{acciones}</div>}
        </motion.header>
        {children}
      </div>
    </section>
  );
}

export function HojaPagina({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 -mt-8 rounded-t-[32px] bg-surface px-4 pb-2 pt-3 sm:px-6">
      <div
        aria-hidden="true"
        className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-surface-container-highest"
      />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6">{children}</div>
    </div>
  );
}

/**
 * Botón píldora de cabecera oscura: blanco protagonista o cristal secundario.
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
          ? 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#0B2E1D] shadow-card-elevated'
          : 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-white/14 px-5 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20'
      }
    >
      {children}
    </motion.button>
  );
}
