import {
  CalendarDays,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Category } from '../types';
import { getLocalDateString } from '../lib/format';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface FilterSidebarProps {
  eventDate: string;
  onDateChange: (date: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedLetter: string | null;
  onLetterChange: (letter: string | null) => void;
  selectedCategoryId: number | null;
  onCategoryChange: (categoryId: number | null) => void;
  categories: Category[];
  categoriesLoading: boolean;
  onClearFilters: () => void;
  activeFilterCount: number;
  onOpenAdmin: () => void;
}

export function FilterSidebar({
  eventDate,
  onDateChange,
  searchQuery,
  onSearchChange,
  selectedLetter,
  onLetterChange,
  selectedCategoryId,
  onCategoryChange,
  categories,
  categoriesLoading,
  onClearFilters,
  activeFilterCount,
  onOpenAdmin,
}: FilterSidebarProps) {
  const todayStr = getLocalDateString(0);
  const tomorrowStr = getLocalDateString(1);
  const plus7Str = getLocalDateString(7);

  const quickDates = [
    { label: 'Hoje', value: todayStr },
    { label: 'Amanhã', value: tomorrowStr },
    { label: '+7 dias', value: plus7Str },
  ];

  return (
    <aside
      aria-label="Filtros e busca do totem"
      className="flex h-full flex-col border-t border-border-soft bg-surface md:w-[30%] md:min-w-[300px] md:border-t-0 md:border-l"
    >
      <div className="kiosk-scroll flex-1 space-y-5 overflow-y-auto p-5">
        {/* 1. Seletor de Data do Evento */}
        <section className="rounded-xl border-2 border-brand/25 bg-brand-soft/60 p-4">
          <label
            htmlFor="event-date-input"
            className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-brand"
          >
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
            Data do Evento
          </label>
          <p className="mt-0.5 text-xs font-medium text-ink-muted">
            Consultamos a disponibilidade em tempo real
          </p>
          <input
            id="event-date-input"
            type="date"
            value={eventDate}
            onChange={(e) => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="mt-3 min-h-[52px] w-full rounded-lg border-2 border-border-soft bg-white px-3.5 text-base font-bold text-ink shadow-xs focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
          />
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {quickDates.map((item) => {
              const isSelected = eventDate === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onDateChange(item.value)}
                  className={`min-h-[48px] rounded-lg px-2 text-xs font-bold transition-colors ${
                    isSelected
                      ? 'bg-brand text-white shadow-xs'
                      : 'border border-border-soft bg-white text-ink hover:border-brand/50 hover:bg-brand-soft'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Busca Instantânea */}
        <section>
          <label
            htmlFor="instant-search-input"
            className="block text-xs font-extrabold uppercase tracking-wide text-ink-muted"
          >
            Buscar tema
          </label>
          <div className="relative mt-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="instant-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder='Ex: "hom", "ara", "princesas"...'
              autoComplete="off"
              className="min-h-[52px] w-full rounded-xl border-2 border-border-soft bg-canvas pr-12 pl-11 text-base font-semibold text-ink placeholder:font-normal placeholder:text-ink-muted/75 focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-1 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:bg-stone-200 hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* 3. Categorias Dinâmicas (PostgreSQL) */}
        <section>
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">
              Categorias e Cenários
            </h2>
          </div>

          {categoriesLoading ? (
            <div className="mt-2.5 flex flex-wrap gap-2" aria-busy="true">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 w-28 animate-pulse rounded-full bg-stone-200"
                />
              ))}
            </div>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {categories.map((category) => {
                const isActive = selectedCategoryId === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      onCategoryChange(isActive ? null : category.id)
                    }
                    className={`min-h-[48px] rounded-full px-4 text-sm font-bold transition-all ${
                      isActive
                        ? 'bg-ink text-white shadow-sm'
                        : 'border-2 border-border-soft bg-canvas text-ink hover:border-brand/50 hover:bg-white'
                    }`}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Filtro Alfabético A-Z Fixo */}
        <section>
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">
            Filtrar por letra inicial
          </h2>
          <div className="mt-2.5 grid grid-cols-6 gap-1.5">
            {ALPHABET.map((letter) => {
              const isActive = selectedLetter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`Filtrar temas que começam com ${letter}`}
                  onClick={() => onLetterChange(isActive ? null : letter)}
                  className={`flex min-h-[48px] items-center justify-center rounded-lg text-sm font-extrabold transition-all ${
                    isActive
                      ? 'bg-brand text-white shadow-sm'
                      : 'border border-border-soft bg-canvas text-ink hover:border-brand/50 hover:bg-brand-soft'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Footer fixo: Limpar filtros + Acesso Admin discreto */}
      <div className="flex items-center gap-2 border-t border-border-soft bg-canvas/80 p-4">
        <button
          type="button"
          onClick={onClearFilters}
          className={`flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition-all ${
            activeFilterCount > 0
              ? 'bg-ink text-white shadow-sm hover:bg-ink/90'
              : 'border-2 border-border-soft bg-white text-ink-muted hover:border-border-strong hover:text-ink'
          }`}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Limpar Filtros</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAdmin}
          aria-label="Acesso Administrativo"
          title="Painel Administrativo"
          className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border-2 border-border-soft bg-white text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
        >
          <Lock className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
