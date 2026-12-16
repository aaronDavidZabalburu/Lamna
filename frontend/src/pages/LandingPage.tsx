import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Lenis from 'lenis';
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { SplashScreen } from '@/components/auth/SplashScreen';
import { BankLogo } from '@/components/bank/BankLogo';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';

const GOOGLE_AUTH_URL = '/oauth2/authorization/google';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75z"
      />
    </svg>
  );
}

const SHOWCASE_BANKS = [
  { code: 'BBVA', name: 'BBVA' },
  { code: 'REVOLUT', name: 'Revolut' },
  { code: 'TRADE_REPUBLIC', name: 'Trade Republic' },
  { code: 'SANTANDER', name: 'Santander' },
  { code: 'CAIXABANK', name: 'CaixaBank' },
  { code: 'ING', name: 'ING' },
  { code: 'N26', name: 'N26' },
  { code: 'MYINVESTOR', name: 'MyInvestor' },
];

function PalabraScroll({
  children,
  progreso,
  rango,
}: {
  children: string;
  progreso: MotionValue<number>;
  rango: [number, number];
}) {
  const opacity = useTransform(progreso, rango, [0.14, 1]);
  const y = useTransform(progreso, rango, [14, 0]);
  return (
    <motion.span style={{ opacity, y }} className="inline-block">
      {children}&nbsp;
    </motion.span>
  );
}

export function LandingPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const { resolvedTheme, setMode } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const [previewPrivate, setPreviewPrivate] = useState(false);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const storySectionRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });

  const { scrollYProgress: storyScroll } = useScroll({
    target: storySectionRef,
    offset: ['start end', 'end start'],
  });

  // Parallax cinematográfico suave en el mockup de teléfono y bloques
  const phoneY = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, -56]);
  const phoneScale = useTransform(heroScroll, [0, 0.6, 1], prefersReducedMotion ? [1, 1, 1] : [1, 1.03, 0.98]);
  const heroCopyY = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, 32]);
  const storyAccentY = useTransform(storyScroll, [0, 1], prefersReducedMotion ? [0, 0] : [24, -24]);
  const phoneRotate = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, -4]);
  const glowY = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, 120]);
  const chipY = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, -90]);
  const chipY2 = useTransform(heroScroll, [0, 1], prefersReducedMotion ? [0, 0] : [0, -40]);

  const fraseRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: fraseScroll } = useScroll({
    target: fraseRef,
    offset: ['start 0.85', 'end 0.45'],
  });
  const { scrollYProgress: paginaScroll } = useScroll();
  const progresoPagina = useSpring(paginaScroll, { stiffness: 90, damping: 24, mass: 0.4 });

  // Lenis activo únicamente dentro de LandingPage y desactivado con reduced-motion
  useEffect(() => {
    if (isLoading || isAuthenticated || prefersReducedMotion) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [isLoading, isAuthenticated, prefersReducedMotion]);

  if (isLoading) {
    return <SplashScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const toggleLightDark = () => {
    setMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-surface text-text-primary">
      <motion.div
        aria-hidden="true"
        style={{ scaleX: progresoPagina }}
        className="fixed inset-x-0 top-0 z-50 h-1 origin-left bg-accent"
      />
      {/* Navbar fija translúcida tonal */}
      <header className="fixed inset-x-0 top-0 z-40 pt-safe bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#top" className="inline-flex items-center gap-2.5">
            <img
              src="/icons/logo-transparente.svg?v=4"
              alt="Lamna"
              width={32}
              height={32}
              className="h-8 w-8"
            />
            <span className="text-lg font-bold tracking-tight">Lamna</span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLightDark}
              aria-label={resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-primary transition-colors hover:bg-surface-container-highest"
            >
              <Icon name={resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'} size={20} />
            </button>

            <a
              href={GOOGLE_AUTH_URL}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
            >
              <span>Entrar</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="pt-20 sm:pt-24">
        {/* Sección Hero con parallax */}
        <section
          ref={heroSectionRef}
          className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pt-8 pb-20 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:pt-14 lg:pb-28"
        >
          <motion.div
            style={{ y: heroCopyY }}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-start gap-6 lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-container px-4 py-1.5 text-xs font-semibold text-on-primary-container">
              <Icon name="auto_awesome" filled size={15} />
              <span>Finanzas personales y de pareja con Gemini</span>
            </div>

            <h1 className="text-5xl font-bold tracking-tight leading-[1.04] sm:text-6xl lg:text-7xl">
              Tus finanzas, con el instinto de un tiburón.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-text-muted sm:text-lg">
              Reúne tus cuentas de bancos españoles y neobancos, analiza tus gastos al instante y
              escanea tickets con inteligencia artificial en una app diseñada para una sola mano.
            </p>

            <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row sm:items-center">
              <a
                href={GOOGLE_AUTH_URL}
                className="inline-flex h-13 items-center justify-center gap-3 rounded-full bg-primary px-7 text-base font-semibold text-on-primary transition-transform active:scale-[0.98] hover:opacity-95"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white">
                  <GoogleMark />
                </span>
                <span>Continuar con Google</span>
              </a>

              <a
                href="#caracteristicas"
                className="inline-flex h-13 items-center justify-center gap-1.5 rounded-full bg-surface-container-high px-6 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
              >
                <span>Descubrir cómo funciona</span>
                <Icon name="arrow_downward" size={18} />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="verified_user" size={16} className="text-primary" />
                Acceso seguro OAuth 2.0
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="devices" size={16} className="text-primary" />
                PWA para iPhone y Android
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="group" size={16} className="text-primary" />
                Cuentas personales y conjuntas
              </span>
            </div>
          </motion.div>

          {/* Mockup interactivo de teléfono flotante con parallax */}
          <div className="relative flex justify-center lg:col-span-6 lg:justify-end">
            <motion.div
              aria-hidden="true"
              style={{ y: glowY }}
              className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/25 blur-3xl"
            />
            <motion.div
              aria-hidden="true"
              style={{ y: chipY }}
              className="absolute -left-2 top-10 z-10 hidden items-center gap-2 rounded-full bg-surface-container px-4 py-2 text-xs font-bold shadow-card-elevated sm:inline-flex lg:left-6"
            >
              <Icon name="document_scanner" filled size={16} className="text-primary" />
              Ticket escaneado · 48,90 €
            </motion.div>
            <motion.div
              aria-hidden="true"
              style={{ y: chipY2 }}
              className="absolute -right-2 bottom-16 z-10 hidden items-center gap-2 rounded-full bg-surface-container px-4 py-2 text-xs font-bold shadow-card-elevated sm:inline-flex"
            >
              <Icon name="savings" filled size={16} className="text-primary" />
              Meta al 82%
            </motion.div>
            <motion.div
              style={{ y: phoneY, scale: phoneScale, rotate: phoneRotate }}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[360px] rounded-[36px] bg-surface-container-highest p-3"
            >
              <div className="flex flex-col gap-4 rounded-[28px] bg-surface p-4">
                {/* Barra superior simulada del dispositivo */}
                <div className="flex items-center justify-between px-1 pt-0.5">
                  <div className="flex items-center gap-2">
                    <img
                      src="/icons/logo-movil.svg?v=4"
                      alt=""
                      width={26}
                      height={26}
                      className="h-6.5 w-6.5 rounded-[8px]"
                    />
                    <span className="text-xs font-semibold text-text-muted">Buenos días, Aarón</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewPrivate((p) => !p)}
                    aria-label={previewPrivate ? 'Mostrar importes de ejemplo' : 'Ocultar importes de ejemplo'}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-text-muted transition-colors hover:text-text-primary"
                  >
                    <Icon name={previewPrivate ? 'visibility_off' : 'visibility'} size={17} />
                  </button>
                </div>

                {/* Tarjeta Hero de Balance dentro del mockup */}
                <div className="rounded-[22px] bg-primary p-5 text-on-primary">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium opacity-85">Balance total</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-on-primary/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                      <Icon name="trending_up" size={14} />
                      +8,4%
                    </span>
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                    {previewPrivate ? '•••• €' : '18.420,60 €'}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-on-primary/12 px-3 py-2">
                      <span className="block text-[10px] opacity-80">Ingresos mes</span>
                      <span className="text-xs font-semibold tabular-nums">
                        {previewPrivate ? '•••• €' : '+2.650,00 €'}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-on-primary/12 px-3 py-2">
                      <span className="block text-[10px] opacity-80">Gastos mes</span>
                      <span className="text-xs font-semibold tabular-nums">
                        {previewPrivate ? '•••• €' : '-1.140,35 €'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mini tarjetas multi-banco */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { code: 'BBVA', label: 'Nómina', amount: '6.240 €' },
                    { code: 'REVOLUT', label: 'Diaria', amount: '1.890 €' },
                    { code: 'TRADE_REPUBLIC', label: 'Ahorro', amount: '10.290 €' },
                  ].map((acc) => (
                    <div
                      key={acc.code}
                      className="flex flex-col gap-2 rounded-[18px] bg-surface-container p-2.5"
                    >
                      <BankLogo bankCode={acc.code} bankName={acc.label} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-[11px] text-text-muted">{acc.label}</p>
                        <p className="truncate text-xs font-bold tabular-nums">
                          {previewPrivate ? '•••• €' : acc.amount}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Último movimiento simulado */}
                <div className="flex items-center justify-between rounded-[18px] bg-surface-container px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                      <Icon name="shopping_cart" filled size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">Mercadona · Ticket IA</p>
                      <p className="text-[11px] text-text-muted">Hoy · Revolut</p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold tabular-nums text-danger">
                    {previewPrivate ? '•••• €' : '-48,90 €'}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Frase protagonista que se ilumina palabra a palabra */}
        <section ref={fraseRef} className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 lg:py-36">
          <p className="text-4xl font-bold leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl">
            {'Cada euro que entra. Cada euro que sale. Todo claro, sin hojas de cálculo.'
              .split(' ')
              .map((palabra, i, arr) => (
                <PalabraScroll
                  key={i}
                  progreso={fraseScroll}
                  rango={[i / arr.length, (i + 1) / arr.length]}
                >
                  {palabra}
                </PalabraScroll>
              ))}
          </p>
        </section>

        {/* Marquesina de bancos */}
        <div aria-hidden="true" className="relative overflow-hidden py-4 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <motion.div
            animate={prefersReducedMotion ? undefined : { x: ['0%', '-50%'] }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            className="flex w-max items-center gap-10 pr-10"
          >
            {[...SHOWCASE_BANKS, ...SHOWCASE_BANKS].map((bank, i) => (
              <span key={`${bank.code}-${i}`} className="inline-flex items-center gap-2.5 opacity-70">
                <BankLogo bankCode={bank.code} bankName={bank.name} size="sm" />
                <span className="text-sm font-semibold">{bank.name}</span>
              </span>
            ))}
          </motion.div>
        </div>

        {/* Storytelling en scroll (3 bloques progresivos) */}
        <section
          id="caracteristicas"
          ref={storySectionRef}
          className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 lg:gap-10 lg:py-20"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45 }}
            className="max-w-2xl"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">
              Diseñada para tu día a día
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Claridad radical en cada euro que entra y sale.
            </h2>
          </motion.div>

          {/* Bloque 1: Control Multi-Banco real */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="sticky top-24 grid grid-cols-1 items-center gap-8 rounded-[28px] bg-surface-container p-6 shadow-card-elevated sm:p-8 lg:grid-cols-12 lg:p-10"
          >
            <div className="flex flex-col gap-4 lg:col-span-5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                <Icon name="account_balance" filled size={24} />
              </span>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Control Multi-Banco real
              </h3>
              <p className="text-sm leading-relaxed text-text-muted sm:text-base">
                Catálogo nativo con 38 entidades de España, neobancos y plataformas de inversión.
                Identifica de un vistazo tus cuentas personales y conjuntas sin hojas de cálculo.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="rounded-full bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold">
                  Banca tradicional
                </span>
                <span className="rounded-full bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold">
                  Neobancos & Inversión
                </span>
                <span className="rounded-full bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold">
                  Cuentas compartidas
                </span>
              </div>
            </div>

            <motion.div
              style={{ y: storyAccentY }}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7"
            >
              {SHOWCASE_BANKS.map((bank) => (
                <div
                  key={bank.code}
                  className="flex flex-col items-center gap-2.5 rounded-[20px] bg-surface-container-high p-4 text-center"
                >
                  <BankLogo bankCode={bank.code} bankName={bank.name} size="md" />
                  <span className="text-xs font-semibold text-text-primary">{bank.name}</span>
                </div>
              ))}
            </motion.div>
          </motion.article>

          {/* Bloque 2: Asistente IA con Gemini */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="sticky top-24 grid grid-cols-1 items-center gap-8 rounded-[28px] bg-surface-container p-6 shadow-card-elevated sm:p-8 lg:grid-cols-12 lg:p-10"
          >
            <div className="order-2 flex flex-col gap-3 rounded-[20px] bg-surface-container-high p-5 lg:order-1 lg:col-span-7">
              <div className="self-end rounded-[20px] rounded-br-md bg-primary px-4 py-3 text-sm text-on-primary">
                ¿Cuánto llevo gastado este mes en restaurantes y cómo puedo ahorrar 200 €?
              </div>
              <div className="flex items-start gap-3 self-start rounded-[20px] rounded-bl-md bg-surface-container p-4 text-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                  <Icon name="auto_awesome" filled size={18} />
                </span>
                <div className="space-y-1.5">
                  <p className="font-semibold">Resumen en tiempo real con Gemini</p>
                  <p className="text-xs leading-relaxed text-text-muted">
                    Este mes sumas <strong className="text-text-primary tabular-nums">184,50 €</strong> en
                    Restaurantes. Si automatizas una transferencia semanal de 50 € a tu cuenta de
                    ahorro al cobrar, alcanzarás tu objetivo sin tocar tu colchón de emergencia.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-full bg-primary-container px-4 py-2.5 text-xs font-semibold text-on-primary-container">
                <span className="inline-flex items-center gap-2">
                  <Icon name="document_scanner" filled size={18} />
                  Ticket detectado: Mercadona · 48,90 € · SUPERMERCADO
                </span>
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] text-on-primary">
                  96% conf.
                </span>
              </div>
            </div>

            <div className="order-1 flex flex-col gap-4 lg:order-2 lg:col-span-5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                <Icon name="auto_awesome" filled size={24} />
              </span>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Asistente IA con Gemini
              </h3>
              <p className="text-sm leading-relaxed text-text-muted sm:text-base">
                Sube una foto o PDF de cualquier ticket o factura para extraer concepto, importe y
                categoría en segundos. Conversa en streaming con un asesor que conoce tus saldos reales.
              </p>
            </div>
          </motion.article>

          {/* Bloque 3: Pensada para una sola mano */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="sticky top-24 grid grid-cols-1 items-center gap-8 rounded-[28px] bg-surface-container p-6 shadow-card-elevated sm:p-8 lg:grid-cols-12 lg:p-10"
          >
            <div className="flex flex-col gap-4 lg:col-span-5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                <Icon name="smartphone" filled size={24} />
              </span>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Pensada para una sola mano
              </h3>
              <p className="text-sm leading-relaxed text-text-muted sm:text-base">
                Instálala como PWA nativa en tu iPhone o Android. Barra inferior ergonómica, modo
                claro y oscuro Google Pixel, protección anti-zoom en Safari y privacidad en un toque.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
              {[
                {
                  icon: 'install_mobile',
                  title: 'PWA Instalable',
                  desc: 'Icono nativo en pantalla de inicio con arranque instantáneo.',
                },
                {
                  icon: 'palette',
                  title: 'Material Design 3',
                  desc: 'Superficies tonales limpias, alto contraste y modo noche real.',
                },
                {
                  icon: 'visibility_off',
                  title: 'Modo Privacidad',
                  desc: 'Oculta todos tus saldos al instante con un toque en el ojo.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container-high p-5"
                >
                  <Icon name={item.icon} filled size={24} className="text-primary" />
                  <h4 className="text-sm font-bold">{item.title}</h4>
                  <p className="text-xs leading-relaxed text-text-muted">{item.desc}</p>
                </div>
              ))}
            </div>
          </motion.article>
        </section>

        {/* CTA Final */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="hero-card relative flex flex-col items-center gap-6 overflow-hidden rounded-[32px] px-6 py-14 text-center text-white shadow-hero sm:px-10 sm:py-20"
          >
            <img
              src="/icons/logo-movil.svg?v=4"
              alt="Lamna AI"
              width={64}
              height={64}
              className="h-16 w-16 rounded-[18px]"
            />
            <h2 className="max-w-xl text-4xl font-bold tracking-tight sm:text-5xl">
              Toma el control de tus finanzas hoy mismo.
            </h2>
            <p className="max-w-lg text-sm opacity-90 sm:text-base">
              Inicia sesión con tu cuenta de Google en segundos. Sin configuraciones complejas ni
              tarjetas de crédito.
            </p>
            <a
              href={GOOGLE_AUTH_URL}
              className="inline-flex h-13 items-center gap-3 rounded-full bg-primary px-8 text-base font-semibold text-on-primary transition-transform active:scale-[0.98] hover:opacity-95"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white">
                <GoogleMark />
              </span>
              <span>Empezar con Google</span>
            </a>
          </motion.div>
        </section>
      </main>

      {/* Footer limpio con Badge de Autoría obligatorio */}
      <footer className="mx-auto max-w-6xl px-4 pt-4 pb-10 pb-safe sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 rounded-[24px] bg-surface-container px-6 py-5 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/logo-transparente.svg?v=4"
              alt="Lamna"
              width={24}
              height={24}
              className="h-6 w-6"
            />
            <span className="text-sm font-semibold">Lamna AI</span>
            <span className="text-xs text-text-muted">·</span>
            <a
              href="/privacidad"
              className="text-xs font-medium text-text-muted transition-colors hover:text-text-primary"
            >
              Privacidad
            </a>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-4 py-2 text-center text-xs font-semibold text-text-primary">
            <Icon name="code" size={16} className="text-primary" />
            <span>Construida con Inteligencia Artificial · Orquestada por un estudiante de 2º DAW</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
