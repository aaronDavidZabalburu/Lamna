import type { ReactNode } from 'react';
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

function renderBankVector(code: string): ReactNode | null {
  switch (code) {
    case 'BBVA':
      return (
        <svg viewBox="0 0 64 32" className="h-full w-full" aria-hidden="true">
          <text
            x="3"
            y="24"
            fill="#004481"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="17"
            letterSpacing="-0.8"
          >
            BBV
          </text>
          <text
            x="45"
            y="20"
            fill="#004481"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="17"
          >
            A
          </text>
        </svg>
      );

    case 'REVOLUT':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M11 7h11.5c5.4 0 9.1 3 9.1 7.8 0 3.7-2.2 6.4-5.7 7.3L32 33h-6.4l-5.5-10.1h-3.6V33H11V7zm5.5 4.8v6.5h5.4c2.5 0 4.1-1.2 4.1-3.3 0-2-1.6-3.2-4.1-3.2h-5.4z"
            fill="#191C1F"
          />
        </svg>
      );

    case 'TRADE_REPUBLIC':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="6" y="8" width="28" height="4.8" rx="2.4" fill="#111111" />
          <path
            d="M17.4 15.2h5.2V32h-5.2V15.2z"
            fill="#111111"
          />
          <path
            d="M24.2 18.2h4.2c2.8 0 4.8 1.7 4.8 4.2 0 1.8-1 3.2-2.6 3.8L33.6 32h-4.4l-2.4-5h-2.6v-8.8z"
            fill="#111111"
          />
        </svg>
      );

    case 'SANTANDER':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M20.5 6.5c.6 3.5-2.6 5.8-2.6 9.1 0 1.8 1.2 3.1 2.7 3.9-1.7-2.6 1.7-5.6 1.7-9.1 2.9 2.2 4.4 5.2 4.4 8.2 0 2.5-1 4.8-2.7 6.5 3.6-.8 6.5-3.4 6.5-6.9 0-2.6-1.4-4.7-3.4-6.3 5 1.9 7.9 5.5 7.9 9.7 0 5.6-6.2 9.9-15 9.9S5 27.2 5 21.6c0-4.2 3-7.8 8-9.7-2 1.6-3.4 3.7-3.4 6.3 0 3.5 2.9 6.1 6.5 6.9-1.8-1.8-2.8-4-2.8-6.6 0-4.3 3.4-7.9 7.2-12z"
            fill="#EC0000"
          />
        </svg>
      );

    case 'CAIXABANK':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M20 12.5l2.5 5.6 6.1.6-4.6 4 1.4 6-5.4-3.2-5.4 3.2 1.4-6-4.6-4 6.1-.6L20 12.5z"
            fill="#007EAE"
          />
          <circle cx="29.5" cy="11" r="3.4" fill="#FFCC00" />
          <circle cx="11" cy="11.5" r="2.7" fill="#E30613" />
          <circle cx="20" cy="32.5" r="2.6" fill="#007EAE" />
        </svg>
      );

    case 'ING':
      return (
        <svg viewBox="0 0 64 32" className="h-full w-full" aria-hidden="true">
          <rect x="4" y="6" width="56" height="20" rx="10" fill="#FF6200" />
          <text
            x="32"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="14.5"
            letterSpacing="1"
          >
            ING
          </text>
        </svg>
      );

    case 'KUTXABANK':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="8" y="8" width="6.5" height="24" rx="2" fill="#007A33" />
          <path d="M16 20L27.5 8.5h6.5L22.5 20 34 31.5h-6.5L16 20z" fill="#007A33" />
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

    case 'SABADELL':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M8 14.5C12.5 10 20 8.5 32 10.5L29 17.5C21 16 14 17 8 21V14.5z"
            fill="#006EC1"
          />
          <path
            d="M11 22.5C19 24 26 23 32 19v6.5C27.5 30 20 31.5 8 29.5l3-7z"
            fill="#009FE3"
          />
        </svg>
      );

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

    case 'N26':
      return (
        <svg viewBox="0 0 48 40" className="h-full w-full" aria-hidden="true">
          <rect x="8" y="6" width="32" height="3.2" rx="1.6" fill="#36A18B" />
          <text
            x="24"
            y="25.5"
            textAnchor="middle"
            fill="#191C1F"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="16"
            letterSpacing="-0.5"
          >
            N26
          </text>
          <rect x="8" y="30.5" width="32" height="3.2" rx="1.6" fill="#36A18B" />
        </svg>
      );

    case 'BANKINTER':
      return (
        <svg viewBox="0 0 48 40" className="h-full w-full" aria-hidden="true">
          <rect x="4" y="6" width="40" height="28" rx="8" fill="#FF7900" />
          <text
            x="24"
            y="26"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="18"
            letterSpacing="-0.6"
          >
            bk
          </text>
        </svg>
      );

    case 'UNICAJA':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M10 9h6v13.5c0 3.2 1.8 5 4 5s4-1.8 4-5V9h6v13.5c0 6.4-4.2 10.5-10 10.5s-10-4.1-10-10.5V9z"
            fill="#00843D"
          />
          <circle cx="20" cy="11" r="3" fill="#8CC63F" />
        </svg>
      );

    case 'ABANCA':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M13 32L21.5 8h5.2L18.2 32H13z" fill="#0066B3" />
          <path d="M22.5 32L28 16.5h4.8L27.3 32h-4.8z" fill="#00A1E0" />
          <circle cx="11.5" cy="14" r="3.5" fill="#0066B3" />
        </svg>
      );

    case 'IBERCAJA':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="8" y="8" width="24" height="24" rx="7" fill="#004990" />
          <text
            x="20"
            y="25.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            fontWeight="800"
            fontSize="15"
          >
            ib
          </text>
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

    case 'WISE':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="4" y="4" width="32" height="32" rx="10" fill="#9FE870" />
          <path
            d="M13.5 13h14.5l-4.2 5.2 4.2 4.8h-9.2l-1.8 6h-4.8l4.1-13-2.8-3z"
            fill="#163300"
          />
        </svg>
      );

    case 'PAYPAL':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M14.2 8h9.2c4.4 0 7 2.2 6.3 6.2-.7 4.4-3.8 6.8-8.3 6.8h-3.6l-1.5 8.5H11L14.2 8z"
            fill="#003087"
          />
          <path
            d="M18.6 13.5h7.8c3.6 0 5.7 1.8 5.1 5.1-.6 3.7-3.2 5.7-6.9 5.7h-3.1l-1.3 7.2h-4.7l3.1-18z"
            fill="#0079C1"
            opacity="0.92"
          />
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
  const vector = normalizedCode ? renderBankVector(normalizedCode) : null;
  const fallbackColor = brandColor || '#0F6D4F';
  const showGenericIcon = !normalizedCode || normalizedCode === 'OTHER';
  const initials = !vector && !showGenericIcon ? getInitials(bankName, normalizedCode) : null;

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white select-none ${sizeSpec.box} ${className}`.trim()}
      title={bankName ?? (normalizedCode || 'Cuenta')}
      aria-label={bankName ?? (normalizedCode || 'Entidad bancaria')}
    >
      {vector ? (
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
