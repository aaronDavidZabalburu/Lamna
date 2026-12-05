import { useMemo, useState } from 'react';
import type { BankInfo } from '@/api';
import { BankLogo } from '@/components/bank/BankLogo';
import { Icon } from '@/components/ui/Icon';

type PickerFilter = 'ALL' | 'ONLINE_INVESTMENT' | 'TRADITIONAL' | 'OTHER';

const FILTER_CHIPS: { id: PickerFilter; label: string }[] = [
  { id: 'ALL', label: 'Todos' },
  { id: 'ONLINE_INVESTMENT', label: 'Online e Inversión' },
  { id: 'TRADITIONAL', label: 'Tradicionales' },
  { id: 'OTHER', label: 'Otros' },
];

export interface BankPickerProps {
  banks: BankInfo[];
  selectedCode: string | null;
  onSelect: (bankCode: string | null) => void;
}

export function BankPicker({ banks, selectedCode, onSelect }: BankPickerProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PickerFilter>('ALL');

  const filteredBanks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return banks.filter((bank) => {
      const matchesFilter =
        filter === 'ALL' ||
        (filter === 'ONLINE_INVESTMENT'
          ? bank.category === 'ONLINE' || bank.category === 'INVESTMENT'
          : bank.category === filter);

      const matchesSearch =
        term.length === 0 ||
        bank.name.toLowerCase().includes(term) ||
        bank.code.toLowerCase().includes(term);

      return matchesFilter && matchesSearch;
    });
  }, [banks, search, filter]);

  return (
    <div className="flex flex-col gap-3">
      {/* Buscador píldora en tiempo real */}
      <div className="relative">
        <Icon
          name="search"
          size={19}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar BBVA, Revolut, Trade Republic…"
          className="w-full rounded-full bg-surface-container-high py-2.5 pr-9 pl-10 text-base text-text-primary outline-none placeholder:text-text-muted focus:bg-surface-container-highest"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Limpiar búsqueda de banco"
            className="absolute top-1/2 right-2.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-text-muted hover:text-text-primary"
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </div>

      {/* Chips de categoría */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-0.5">
        {FILTER_CHIPS.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-high text-text-muted hover:text-text-primary'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Cuadrícula táctil */}
      {filteredBanks.length === 0 ? (
        <p className="rounded-[20px] bg-surface-container-high px-4 py-5 text-center text-xs text-text-muted">
          No se encontró ninguna entidad para &ldquo;{search}&rdquo;.
        </p>
      ) : (
        <div className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
          {filteredBanks.map((bank) => {
            const selected = selectedCode === bank.code;
            return (
              <button
                key={bank.code}
                type="button"
                onClick={() => onSelect(selected ? null : bank.code)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-[18px] p-2.5 text-left transition-colors ${
                  selected
                    ? 'bg-primary-container text-on-primary-container'
                    : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                }`}
              >
                <BankLogo
                  bankCode={bank.code}
                  brandColor={bank.brandColor}
                  bankName={bank.name}
                  size="xs"
                />
                <span className="min-w-0 flex-1 truncate text-xs font-semibold">{bank.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
