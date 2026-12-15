export function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Cargando Lamna"
      className="flex min-h-dvh w-full items-center justify-center bg-surface"
    >
      <div className="flex flex-col items-center gap-3">
        <img
          src="/icons/logo-transparente.svg?v=4"
          alt="Lamna AI"
          width={64}
          height={64}
          className="h-16 w-16 animate-pulse"
        />
        <span className="sr-only">Cargando tu espacio financiero…</span>
      </div>
    </div>
  );
}
