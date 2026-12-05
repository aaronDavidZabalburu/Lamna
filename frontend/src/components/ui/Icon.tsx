import type { CSSProperties } from 'react';

export interface IconProps {
  name: string;
  filled?: boolean;
  size?: number;
  weight?: 100 | 200 | 300 | 400 | 500 | 600 | 700;
  className?: string;
  'aria-label'?: string;
}

export function Icon({
  name,
  filled = false,
  size = 24,
  weight = 500,
  className = '',
  'aria-label': ariaLabel,
}: IconProps) {
  const style: CSSProperties = {
    fontSize: `${size}px`,
    width: `${size}px`,
    height: `${size}px`,
    fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${Math.min(48, Math.max(20, size))}`,
  };

  return (
    <span
      className={`material-symbols-rounded shrink-0 ${className}`.trim()}
      style={style}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
    >
      {name}
    </span>
  );
}
