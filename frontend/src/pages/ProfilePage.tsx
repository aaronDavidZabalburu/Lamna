import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { InstallPwaBanner } from '@/components/pwa/InstallPwaBanner';
import { Icon } from '@/components/ui/Icon';
import { usePrivacy } from '@/context/PrivacyContext';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';

const THEME_MODES: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: 'system', label: 'Sistema', icon: 'contrast' },
  { mode: 'light', label: 'Claro', icon: 'light_mode' },
  { mode: 'dark', label: 'Oscuro', icon: 'dark_mode' },
];

export function ProfilePage() {
  const { user, logout, isLoggingOut } = useAuth();
  const { mode, setMode } = useTheme();
  const { hideBalances, toggleHideBalances } = usePrivacy();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast('Sesión cerrada correctamente');
    navigate('/', { replace: true });
  };

  return (
    <section className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Perfil y ajustes</h1>
        <p className="mt-0.5 text-sm text-text-muted">
          Personaliza tu experiencia y gestiona tu sesión de Google.
        </p>
      </header>

      {/* Tarjeta de usuario */}
      <div className="flex items-center gap-4 rounded-[24px] bg-surface-container p-5 sm:p-6">
        {user?.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="h-14 w-14 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-container text-xl font-bold text-on-primary-container">
            {user?.name?.charAt(0).toUpperCase() ?? 'L'}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{user?.name ?? 'Usuario Lamna'}</p>
          <p className="truncate text-sm text-text-muted">{user?.email}</p>
        </div>
      </div>

      {/* Banner de instalación PWA */}
      <InstallPwaBanner />

      {/* Preferencias */}
      <div className="flex flex-col gap-4 rounded-[24px] bg-surface-container p-5 sm:p-6">
        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-semibold">Apariencia</span>
          <div className="grid grid-cols-3 gap-2 rounded-full bg-surface-container-high p-1">
            {THEME_MODES.map((opt) => {
              const active = mode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => setMode(opt.mode)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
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
        </div>

        <div className="flex items-center justify-between gap-4 rounded-[20px] bg-surface-container-high px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Icon
              name={hideBalances ? 'visibility_off' : 'visibility'}
              filled={hideBalances}
              size={22}
              className="text-primary"
            />
            <div>
              <p className="text-sm font-semibold">Ocultar importes por defecto</p>
              <p className="text-xs text-text-muted">Muestra •••• € en saldos y movimientos</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hideBalances}
            onClick={toggleHideBalances}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full px-1 transition-colors ${
              hideBalances ? 'bg-primary' : 'bg-surface-container-highest'
            }`}
          >
            <span
              className={`h-6 w-6 rounded-full transition-transform ${
                hideBalances
                  ? 'translate-x-6 bg-on-primary'
                  : 'translate-x-0 bg-text-muted'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-danger-container px-5 text-sm font-semibold text-on-danger-container transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Icon name="logout" size={20} />
          <span>{isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
        </button>
      </div>
    </section>
  );
}
