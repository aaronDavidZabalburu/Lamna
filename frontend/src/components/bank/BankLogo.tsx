import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';

export type BankLogoSize = 'xs' | 'sm' | 'md' | 'lg';

export interface BankLogoProps {
  bankCode?: string | null;
  brandColor?: string | null;
  bankName?: string | null;
  size?: BankLogoSize;
  className?: string;
}

const SIZE_CLASSES: Record<BankLogoSize, { box: string; iconPx: number; monoText: string }> = {
  xs: { box: 'h-8 w-8 rounded-xl p-1', iconPx: 18, monoText: 'text-[11px]' },
  sm: { box: 'h-10 w-10 rounded-2xl p-1.5', iconPx: 20, monoText: 'text-xs' },
  md: { box: 'h-11 w-11 rounded-2xl p-1.5', iconPx: 22, monoText: 'text-sm' },
  lg: { box: 'h-14 w-14 rounded-2xl p-2', iconPx: 26, monoText: 'text-base' },
};

/**
 * Entidades con logotipo oficial empaquetado en local
 * (`frontend/public/icons/banks/<codigo>.svg`). Sin llamadas a terceros
 * y disponibles sin conexión en la PWA. Los logotipos pertenecen a sus
 * respectivos propietarios y solo identifican las cuentas del usuario.
 */
const BANK_LOGO_FILES = new Set([
  'ABANCA',
  'B100',
  'BANC_MEDIOLANUM',
  'BANCA_MARCH',
  'BANKINTER',
  'BBVA',
  'BUNQ',
  'CAIXABANK',
  'CAJA_RURAL',
  'CAJAMAR',
  'CAJASUR',
  'DEUTSCHE_BANK',
  'EVO_BANCO',
  'IBERCAJA',
  'ING',
  'KUTXABANK',
  'N26',
  'ORANGE_BANK',
  'PAYPAL',
  'PIBANK',
  'REVOLUT',
  'SABADELL',
  'SANTANDER',
  'SELF_BANK',
  'TARGOBANK',
  'TRADE_REPUBLIC',
  'TRIODOS',
  'UNICAJA',
  'WISE',
]);

function getInitials(bankName?: string | null, bankCode?: string | null): string | null {
  const source = bankName?.trim() || bankCode?.replace(/_/g, ' ').trim();
  if (!source) {
    return null;
  }
  const words = source
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['de', 'del', 'la', 'el', 'banco', 'banc'].includes(w.toLowerCase()));

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const primary = words[0] ?? source;
  return primary.slice(0, 2).toUpperCase();
}

/**
 * Vectores de reserva para entidades sin logotipo oficial disponible en
 * vector (Openbank, Imagin, Laboral Kutxa y MyInvestor no lo publican en
 * abierto) y para efectivo.
 */
function renderBankVector(code: string): ReactNode | null {
  switch (code) {
    case 'OPENBANK':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="12" fill="none" stroke="#FF1B4B" strokeWidth="5.2" />
          <circle cx="29.5" cy="10.5" r="3" fill="#FF1B4B" />
        </svg>
      );

    case 'IMAGIN':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="10.5" r="4.2" fill="#00C1D5" />
          <rect x="16.2" y="17.5" width="7.6" height="15.5" rx="3.8" fill="#00C1D5" />
        </svg>
      );

    case 'LABORAL_KUTXA':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="6" y="7" width="12" height="26" rx="4" fill="#781D7E" />
          <path d="M21 7h12.5v11.5H21z" fill="#B52278" />
          <path d="M21 21.5h12.5V33H21z" fill="#E40046" />
        </svg>
      );

    case 'MYINVESTOR':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="7" y="22" width="5.5" height="11" rx="2" fill="#1D2B4F" />
          <rect x="17.2" y="15" width="5.5" height="18" rx="2" fill="#1D2B4F" />
          <rect x="27.5" y="8" width="5.5" height="25" rx="2" fill="#3B82F6" />
        </svg>
      );

    case 'CASH':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="5" y="11" width="30" height="18" rx="5" fill="#10B981" />
          <circle cx="20" cy="20" r="4.8" fill="#FFFFFF" />
          <circle cx="11" cy="20" r="1.8" fill="#D1FAE5" />
          <circle cx="29" cy="20" r="1.8" fill="#D1FAE5" />
        </svg>
      );

    default:
      return null;
  }
}

export function BankLogo({
  bankCode,
  brandColor,
  bankName,
  size = 'md',
  className = '',
}: BankLogoProps) {
  const normalizedCode = bankCode?.trim().toUpperCase() ?? '';
  const sizeSpec = SIZE_CLASSES[size];
  const [logoError, setLogoError] = useState(false);

  const hasLogoFile = BANK_LOGO_FILES.has(normalizedCode) && !logoError;
  const vector = !hasLogoFile && normalizedCode ? renderBankVector(normalizedCode) : null;
  const fallbackColor = brandColor || '#6D28D9';
  const showGenericIcon = !normalizedCode || normalizedCode === 'OTHER';
  const initials = !hasLogoFile && !vector && !showGenericIcon
    ? getInitials(bankName, normalizedCode)
    : null;

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white select-none ${sizeSpec.box} ${className}`.trim()}
      title={bankName ?? (normalizedCode || 'Cuenta')}
      aria-label={bankName ?? (normalizedCode || 'Entidad bancaria')}
    >
      {hasLogoFile ? (
        <img
          src={`/icons/banks/${normalizedCode.toLowerCase()}.svg`}
          alt=""
          aria-hidden="true"
          draggable={false}
          onError={() => setLogoError(true)}
          className="h-full w-full object-contain"
        />
      ) : vector ? (
        vector
      ) : initials ? (
        <span
          className={`font-extrabold tracking-tight leading-none ${sizeSpec.monoText}`}
          style={{ color: fallbackColor }}
        >
          {initials}
        </span>
      ) : (
        <span style={{ color: fallbackColor }} className="inline-flex items-center justify-center">
          <Icon name="account_balance" filled size={sizeSpec.iconPx} />
        </span>
      )}
    </div>
  );
}
