import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { ApiError, banksApi, type BankCategory } from '@/api';
import { Icon } from '@/components/ui/Icon';
import { InstallPwaBanner } from '@/components/pwa/InstallPwaBanner';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: 'system', label: 'Sistema', icon: 'contrast' },
  { mode: 'light', label: 'Claro', icon: 'light_mode' },
  { mode: 'dark', label: 'Oscuro', icon: 'dark_mode' },
];

const BANK_CATEGORIES: { value: BankCategory | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'TRADITIONAL', label: 'Tradicionales' },
  { value: 'ONLINE', label: 'Online' },
  { value: 'INVESTMENT', label: 'Inversión' },
  { value: 'OTHER', label: 'Otros' },
];

const TOKEN_SWATCHES = [
  { name: 'surface', varName: '--surface', textVar: '--text-primary' },
  { name: 'surface-container', varName: '--surface-container', textVar: '--text-primary' },
  { name: 'surface-container-high', varName: '--surface-container-high', textVar: '--text-primary' },
  { name: 'surface-container-highest', varName: '--surface-container-highest', textVar: '--text-primary' },
  { name: 'primary', varName: '--primary', textVar: '--on-primary' },
  { name: 'primary-container', varName: '--primary-container', textVar: '--on-primary-container' },
  { name: 'danger', varName: '--danger', textVar: '--on-danger' },
  { name: 'danger-container', varName: '--danger-container', textVar: '--on-danger-container' },
];

export function App() {
  const { mode, resolvedTheme, setMode } = useTheme();
  const [selectedCategory, setSelectedCategory] = useState<BankCategory | 'ALL'>('ALL');
  const [demoBalance, setDemoBalance] = useState(14_820.45);
  const [sampleSearch, setSampleSearch] = useState('');

  const banksQuery = useQuery({
    queryKey: ['banks'],
    queryFn: ({ signal }) => banksApi.list(undefined, signal),
  });

  const filteredBanks = (banksQuery.data ?? []).filter((bank) => {
    const matchesCategory = selectedCategory === 'ALL' || bank.category === selectedCategory;
    const matchesSearch =
      sampleSearch.trim().length === 0 ||
      bank.name.toLowerCase().includes(sampleSearch.trim().toLowerCase()) ||
      bank.code.toLowerCase().includes(sampleSearch.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-dvh bg-surface text-text-primary pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Cabecera principal */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-surface-container p-5 sm:p-6"
        >
          <div className="flex items-center gap-3.5">
            <img
              src="/icons/logo-movil.svg"
              alt="Lamna AI"
              width={48}
              height={48}
              className="h-12 w-12 rounded-[14px]"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">Lamna AI v2</h1>
                <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary-container">
                  Design System
                </span>
              </div>
              <p className="mt-0.5 text-sm text-text-muted">
                Material Design 3 · Google Pixel Tonal UI · Tema activo:{' '}
                <strong className="font-semibold text-text-primary">{resolvedTheme}</strong>
              </p>
            </div>
          </div>

          {/* Selector de tema en formato píldora */}
          <div
            role="radiogroup"
            aria-label="Selector de tema"
            className="inline-flex items-center gap-1 rounded-full bg-surface-container-high p-1"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = mode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setMode(opt.mode);
                    toast(`Tema actualizado: ${opt.label}`);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-text-muted hover:text-text-primary'
                  }`}
                >
                  <Icon name={opt.icon} filled={active} size={18} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </motion.header>

        {/* Banner PWA instalable */}
        <InstallPwaBanner previewFallback />

        {/* Identidad de marca + Tipografía + NumberFlow */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-5 rounded-[24px] bg-surface-container p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Identidad visual y logos reales</h2>
              <Icon name="verified" filled size={22} className="text-primary" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center gap-3 rounded-[20px] bg-surface-container-high p-4">
                <img
                  src="/icons/logo-movil.svg"
                  alt="Logo móvil Lamna"
                  width={72}
                  height={72}
                  className="h-18 w-18 rounded-[18px]"
                />
                <span className="text-xs font-medium text-text-muted">logo-movil.svg</span>
              </div>

              <div className="flex flex-col items-center gap-3 rounded-[20px] bg-surface-container-high p-4">
                <img
                  src="/icons/logo-transparente.svg"
                  alt="Isotipo transparente Lamna"
                  width={72}
                  height={72}
                  className="h-18 w-18"
                />
                <span className="text-xs font-medium text-text-muted">logo-transparente.svg</span>
              </div>
            </div>

            <div className="rounded-[20px] bg-surface-container-high p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                Tipografía · Plus Jakarta Sans
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight">Tu economía clara y sin ruido</p>
              <p className="mt-1 text-sm font-normal text-text-muted">
                Pesos 400, 500, 600 y 700 con cifras alineadas <code className="tabular-nums">tabular-nums</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-[24px] bg-surface-container p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-text-muted">
                  Balance de demostración (NumberFlow)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container">
                  <Icon name="trending_up" size={16} />
                  +12,4%
                </span>
              </div>

              <div className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
                <NumberFlow
                  value={demoBalance}
                  locales="es-ES"
                  format={{ style: 'currency', currency: 'EUR' }}
                />
              </div>
              <p className="mt-1 text-xs text-text-muted">
                Transición fluida de importes lista para Dashboard y Analítica en Fase 3.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDemoBalance((v) => +(v + 250.5).toFixed(2))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
              >
                <Icon name="add" size={18} />
                +250,50 €
              </button>
              <button
                type="button"
                onClick={() => setDemoBalance((v) => Math.max(0, +(v - 124.9).toFixed(2)))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-danger-container px-4 py-2.5 text-sm font-semibold text-on-danger-container transition-opacity hover:opacity-90"
              >
                <Icon name="remove" size={18} />
                -124,90 €
              </button>
              <button
                type="button"
                onClick={() => setDemoBalance(14_820.45)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-container-highest px-4 py-2.5 text-sm font-medium text-text-primary transition-opacity hover:opacity-90"
              >
                <Icon name="refresh" size={18} />
                Restablecer
              </button>
            </div>
          </div>
        </section>

        {/* Paleta de tokens M3 */}
        <section className="rounded-[24px] bg-surface-container p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Tokens de elevación tonal (Material 3)</h2>
            <span className="text-xs text-text-muted">Colores sólidos · Sin bordes ni sombras</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TOKEN_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="flex min-h-20 flex-col justify-between rounded-[20px] p-4"
                style={{
                  backgroundColor: `var(${swatch.varName})`,
                  color: `var(${swatch.textVar})`,
                }}
              >
                <span className="text-xs font-semibold">{swatch.name}</span>
                <span className="text-[11px] opacity-80">{swatch.varName}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Verificación de conexión en vivo contra GET /api/v1/banks */}
        <section className="flex flex-col gap-4 rounded-[24px] bg-surface-container p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Icon name="account_balance" filled size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold">Conexión API v1 · Catálogo de Bancos</h2>
                <p className="text-xs text-text-muted">GET /api/v1/banks (cookies + CSRF listos)</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => banksQuery.refetch()}
              disabled={banksQuery.isFetching}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-container-highest disabled:opacity-60"
            >
              <Icon name="sync" size={18} />
              {banksQuery.isFetching ? 'Comprobando…' : 'Reintentar'}
            </button>
          </div>

          {banksQuery.isPending && (
            <div className="rounded-[20px] bg-surface-container-high p-5 text-sm text-text-muted">
              Consultando <code className="font-semibold">/api/v1/banks</code>…
            </div>
          )}

          {banksQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-surface-container-high p-5">
              <div className="flex items-start gap-3">
                <Icon
                  name={
                    banksQuery.error instanceof ApiError && banksQuery.error.isUnauthorized
                      ? 'lock'
                      : 'cloud_off'
                  }
                  filled
                  size={22}
                  className={
                    banksQuery.error instanceof ApiError && banksQuery.error.isUnauthorized
                      ? 'text-primary'
                      : 'text-danger'
                  }
                />
                <div>
                  <p className="text-sm font-semibold">
                    {banksQuery.error instanceof ApiError && banksQuery.error.isUnauthorized
                      ? 'API v1 activa · Sesión requerida (HTTP 401 JSON)'
                      : 'Backend local no disponible en http://localhost:8080'}
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {banksQuery.error instanceof ApiError
                      ? `${banksQuery.error.message} (${banksQuery.error.path})`
                      : 'Inicia el backend Spring Boot en modo dev para verificar el catálogo en vivo.'}
                  </p>
                </div>
              </div>

              {banksQuery.error instanceof ApiError && banksQuery.error.isUnauthorized && (
                <a
                  href="/oauth2/authorization/google"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
                >
                  <Icon name="login" size={18} />
                  Iniciar sesión con Google
                </a>
              )}
            </div>
          )}

          {banksQuery.isSuccess && (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Input >= 16px para verificar cero zoom en iOS Safari */}
                <div className="relative flex-1 sm:max-w-xs">
                  <Icon
                    name="search"
                    size={20}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted"
                  />
                  <input
                    type="search"
                    value={sampleSearch}
                    onChange={(e) => setSampleSearch(e.target.value)}
                    placeholder="Buscar banco (ej. BBVA, Revolut)…"
                    className="w-full rounded-full bg-surface-container-high py-2.5 pr-4 pl-11 text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {BANK_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setSelectedCategory(cat.value)}
                        className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-high text-text-muted hover:text-text-primary'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-xs font-medium text-text-muted">
                Mostrando <strong className="text-text-primary">{filteredBanks.length}</strong> de{' '}
                {banksQuery.data.length} entidades del catálogo oficial.
              </p>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {filteredBanks.map((bank) => (
                  <div
                    key={bank.code}
                    className="flex items-center gap-2.5 rounded-full bg-surface-container-high px-3.5 py-2.5"
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: bank.brandColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium">{bank.name}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
export default App;
