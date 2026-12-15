const EUR_FORMATTER = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
});

const GROUP_DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractIsoDate(isoDateTime?: string | null): string {
  if (!isoDateTime) {
    return todayIsoDate();
  }
  return isoDateTime.slice(0, 10);
}

export function parseDecimalAmount(raw: string): number {
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.');
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : Number.NaN;
}

export function formatDayGroupLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((todayStart.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Hoy';
  }
  if (diffDays === 1) {
    return 'Ayer';
  }
  return GROUP_DATE_FORMATTER.format(target);
}

export function formatCurrency(amount: number, hide = false): string {
  if (hide) {
    return '•••• €';
  }
  return EUR_FORMATTER.format(amount);
}

export function formatSignedCurrency(amount: number, sign: '+' | '-', hide = false): string {
  if (hide) {
    return '•••• €';
  }
  return `${sign}${EUR_FORMATTER.format(Math.abs(amount))}`;
}

/**
 * Importe partido en parte entera y decimales, para la cifra protagonista
 * del dashboard (decimales pequeños y atenuados, estilo fintech premium).
 */
export function formatCurrencyParts(amount: number): { entero: string; decimales: string } {
  const parts = EUR_FORMATTER.formatToParts(amount);
  let entero = '';
  let decimales = '';
  for (const part of parts) {
    if (part.type === 'fraction') {
      decimales = part.value;
    } else if (part.type === 'decimal') {
      decimales = part.value + decimales;
    } else if (part.type !== 'currency' && part.type !== 'literal') {
      entero += part.value;
    }
  }
  return { entero, decimales };
}

export function formatVariationPercent(value: number): string {
  const rounded = Number.isFinite(value) ? value : 0;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(1).replace('.', ',')}%`;
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((todayStart.getTime() - targetStart.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Hoy';
  }
  if (diffDays === 1) {
    return 'Ayer';
  }
  return SHORT_DATE_FORMATTER.format(date);
}

export function getTimeGreeting(fullName?: string | null): string {
  const hour = new Date().getHours();
  const base =
    hour >= 6 && hour < 13
      ? 'Buenos días'
      : hour >= 13 && hour < 20
        ? 'Buenas tardes'
        : 'Buenas noches';

  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName ? `${base}, ${firstName}` : base;
}

const CATEGORY_ICONS: Record<string, string> = {
  SUPERMERCADO: 'shopping_cart',
  RESTAURANTES: 'restaurant',
  HOGAR: 'home',
  TRANSPORTE: 'directions_car',
  OCIO: 'confirmation_number',
  SALUD: 'medical_services',
  SUSCRIPCIONES: 'subscriptions',
  ROPA: 'checkroom',
  NOMINA: 'payments',
  AHORRO: 'savings',
  TRANSFERENCIA: 'swap_horiz',
  OTROS: 'more_horiz',
};

export function getCategoryIcon(category?: string | null): string {
  if (!category) {
    return 'receipt_long';
  }
  return CATEGORY_ICONS[category.trim().toUpperCase()] ?? 'category';
}
