import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'lamna-pwa-install-dismissed';

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const mqStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return mqStandalone || iosStandalone;
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const ua = window.navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const isSafari = /Safari/.test(ua) && !isOtherIosBrowser;
  return isIosDevice && isSafari;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export interface InstallPwaBannerProps {
  className?: string;
  /** Permite mostrar la guía informativa incluso en entornos de demostración del Design System */
  previewFallback?: boolean;
}

export function InstallPwaBanner({ className = '', previewFallback = false }: InstallPwaBannerProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);
  const [installing, setInstalling] = useState(false);

  const standalone = isRunningStandalone();
  const iosSafari = isIosSafari();

  useEffect(() => {
    if (standalone) {
      return;
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [standalone]);

  const handleDismiss = useCallback(() => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, 'true');
    } catch {
      // ignorar si localStorage no está disponible
    }
  }, []);

  const handleInstallClick = useCallback(async () => {
    if (!deferredPrompt) {
      return;
    }
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
        handleDismiss();
      }
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, handleDismiss]);

  if (standalone || dismissed) {
    return null;
  }

  const canPromptNative = deferredPrompt !== null;
  const showIosGuide = !canPromptNative && iosSafari;

  if (!canPromptNative && !showIosGuide && !previewFallback) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Instalar aplicación Lamna"
      className={`flex items-center gap-3 rounded-full bg-primary-container px-4 py-3 text-on-primary-container ${className}`.trim()}
    >
      <img
        src="/icons/logo-movil.svg?v=4"
        alt="Lamna"
        width={36}
        height={36}
        className="h-9 w-9 shrink-0 rounded-[10px]"
      />

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">Instala Lamna en tu dispositivo</p>
        {canPromptNative ? (
          <p className="mt-0.5 text-xs opacity-85">
            Acceso instantáneo a pantalla completa como app nativa.
          </p>
        ) : (
          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs opacity-90">
            <span>Pulsa</span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-surface-container/60 px-2 py-0.5 font-medium">
              <Icon name="ios_share" size={14} />
              Compartir
            </span>
            <span>→ Añadir a pantalla de inicio</span>
          </p>
        )}
      </div>

      {canPromptNative && (
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={installing}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Icon name="download" size={16} />
          <span>{installing ? 'Instalando…' : 'Instalar'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Descartar aviso de instalación"
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-primary-container/80 transition-colors hover:bg-surface-container/40 hover:text-on-primary-container"
      >
        <Icon name="close" size={18} />
      </button>
    </aside>
  );
}
