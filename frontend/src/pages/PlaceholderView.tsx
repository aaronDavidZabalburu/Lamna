import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';

interface PlaceholderPageProps {
  title: string;
  subtitle: string;
  icon: string;
  phaseNote: string;
}

export function PlaceholderView({ title, subtitle, icon, phaseNote }: PlaceholderPageProps) {
  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>
        </div>
      </header>

      <div className="flex flex-col items-start gap-4 rounded-[24px] bg-surface-container p-6 sm:p-8">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
          <Icon name={icon} filled size={28} />
        </span>

        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight">Vista lista para Fase 4</h2>
          <p className="max-w-lg text-sm leading-relaxed text-text-muted">{phaseNote}</p>
        </div>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-container-highest"
        >
          <Icon name="arrow_back" size={18} />
          <span>Volver al inicio</span>
        </Link>
      </div>
    </section>
  );
}
