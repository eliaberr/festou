import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  PartyPopper,
  RotateCcw,
  SearchX,
  X,
} from 'lucide-react';
import type { Category, Decoration, Reservation } from '../types';
import { ApiError, fetchCategories, fetchDecorations } from '../lib/api';
import { formatDateBR, getLocalDateString } from '../lib/format';
import { DecorationCard } from '../components/DecorationCard';
import { FilterSidebar } from '../components/FilterSidebar';
import { ReservationModal } from '../components/ReservationModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function KioskPage() {
  // Filtros e data do evento (nunca salvos em localStorage)
  const [eventDate, setEventDate] = useState<string>(() => getLocalDateString(0));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  // Dados vindos exclusivamente do PostgreSQL via API
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [decorationsLoading, setDecorationsLoading] = useState<boolean>(true);
  const [isRefetching, setIsRefetching] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Modais e feedback visual
  const [selectedDecoration, setSelectedDecoration] = useState<Decoration | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Prompt de instalação PWA (exibido somente quando o navegador suporta)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const hasLoadedOnceRef = useRef<boolean>(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Debounce leve (80ms) na busca instantânea
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Limpa toast automaticamente
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadCategories = useCallback(async (signal?: AbortSignal) => {
    setCategoriesLoading(true);
    try {
      const data = await fetchCategories(signal);
      setCategories(data);
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      console.error('Erro ao carregar categorias:', err);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadCategories, refreshTick]);

  useEffect(() => {
    const controller = new AbortController();

    async function run() {
      if (hasLoadedOnceRef.current) {
        setIsRefetching(true);
      } else {
        setDecorationsLoading(true);
      }
      setErrorMessage(null);

      try {
        const res = await fetchDecorations(
          {
            date: eventDate,
            search: debouncedSearch,
            letter: selectedLetter,
            categoryId: selectedCategoryId,
          },
          controller.signal
        );
        setDecorations(res.data);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : 'Não foi possível conectar ao servidor. Verifique se a API e o PostgreSQL estão ativos.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setDecorationsLoading(false);
          setIsRefetching(false);
        }
      }
    }

    run();
    return () => controller.abort();
  }, [eventDate, debouncedSearch, selectedLetter, selectedCategoryId, refreshTick]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim().length > 0) count += 1;
    if (selectedLetter !== null) count += 1;
    if (selectedCategoryId !== null) count += 1;
    return count;
  }, [searchQuery, selectedLetter, selectedCategoryId]);

  const availableCount = useMemo(
    () => decorations.filter((item) => !item.is_reserved).length,
    [decorations]
  );

  const selectedCategoryName = useMemo(
    () =>
      selectedCategoryId !== null
        ? categories.find((cat) => cat.id === selectedCategoryId)?.name ?? null
        : null,
    [categories, selectedCategoryId]
  );

  function handleClearFilters() {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedLetter(null);
    setSelectedCategoryId(null);
  }

  function handleReserved(reservation: Reservation, decorationName: string) {
    setRefreshTick((t) => t + 1);
    setToastMessage(
      `Reserva #${reservation.id} confirmada: "${decorationName}" para ${formatDateBR(reservation.event_date)}!`
    );
  }

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas md:h-screen md:flex-row md:overflow-hidden">
      {/* COLUNA PRINCIPAL (70% - Esquerda): Vitrine Visual */}
      <main className="relative flex min-h-0 flex-1 flex-col md:h-full md:w-[70%]">
        <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border-soft bg-surface px-6 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
              <PartyPopper className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                Festou <span className="text-brand">Totem</span>
              </h1>
              <p className="text-xs font-medium text-ink-muted sm:text-sm">
                Mais alugados e em alta para a sua festa
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 py-1.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-brand-hover"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Instalar App</span>
              </button>
            )}
            <div className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-border-soft bg-canvas px-4 py-1.5 text-sm font-bold text-ink tabular-nums">
              <CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{formatDateBR(eventDate)}</span>
            </div>
            <div className="inline-flex min-h-[48px] items-center rounded-full bg-teal-bg px-4 py-1.5 text-sm font-extrabold text-teal-ink tabular-nums">
              {availableCount} de {decorations.length} disponíveis
            </div>
          </div>

          {isRefetching && (
            <div
              aria-hidden="true"
              className="absolute right-0 bottom-0 left-0 h-1 overflow-hidden bg-brand-soft"
            >
              <div className="animate-progress-slide h-full w-1/3 bg-brand" />
            </div>
          )}
        </header>

        <div className="kiosk-scroll flex-1 overflow-y-auto p-5 sm:p-6">
          {activeFilterCount > 0 && (
            <div
              aria-label="Filtros ativos"
              className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-border-soft bg-surface px-4 py-2.5 shadow-xs"
            >
              <span className="mr-1 text-xs font-extrabold uppercase tracking-wide text-ink-muted">
                Filtros ativos:
              </span>
              {searchQuery.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  aria-label={`Remover filtro de busca ${searchQuery.trim()}`}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-4 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                >
                  <span>Busca: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {selectedCategoryName && (
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(null)}
                  aria-label={`Remover filtro de categoria ${selectedCategoryName}`}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-white transition-colors hover:bg-ink/85"
                >
                  <span>{selectedCategoryName}</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {selectedLetter && (
                <button
                  type="button"
                  onClick={() => setSelectedLetter(null)}
                  aria-label={`Remover filtro de letra ${selectedLetter}`}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
                >
                  <span>Letra: {selectedLetter}</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {decorationsLoading ? (
            <div
              aria-busy="true"
              aria-label="Carregando temas de decoração"
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-xl border border-border-soft bg-surface"
                >
                  <div className="aspect-[16/10] w-full animate-pulse bg-stone-200" />
                  <div className="space-y-3 p-4">
                    <div className="h-5 w-2/3 animate-pulse rounded bg-stone-200" />
                    <div className="h-4 w-full animate-pulse rounded bg-stone-200" />
                    <div className="h-4 w-4/5 animate-pulse rounded bg-stone-200" />
                    <div className="flex items-center justify-between pt-2">
                      <div className="h-7 w-24 animate-pulse rounded bg-stone-200" />
                      <div className="h-10 w-24 animate-pulse rounded-lg bg-stone-200" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="mx-auto my-12 flex max-w-md flex-col items-center rounded-2xl border-2 border-brand/25 bg-surface p-8 text-center shadow-sm"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
                <AlertCircle className="h-9 w-9" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-ink">
                Falha ao carregar vitrine
              </h2>
              <p className="mt-2 text-sm text-ink-muted">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="mt-6 flex min-h-[52px] items-center gap-2 rounded-xl bg-brand px-6 text-base font-extrabold text-white hover:bg-brand-hover"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                Tentar Novamente
              </button>
            </div>
          ) : decorations.length === 0 ? (
            <div
              role="status"
              className="mx-auto my-12 flex max-w-md flex-col items-center rounded-2xl border border-border-soft bg-surface p-8 text-center shadow-sm"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-canvas text-ink-muted">
                <SearchX className="h-9 w-9" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-ink">
                Nenhum tema encontrado
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                Não encontramos decorações com os filtros atuais. Limpe os filtros para ver todo o catálogo.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-6 flex min-h-[52px] items-center gap-2 rounded-xl bg-ink px-6 text-base font-extrabold text-white hover:bg-ink/90"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                Limpar Filtros
              </button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-5 transition-opacity duration-150 sm:grid-cols-2 xl:grid-cols-3 ${
                isRefetching ? 'opacity-70' : 'opacity-100'
              }`}
            >
              {decorations.map((decoration) => (
                <DecorationCard
                  key={decoration.id}
                  decoration={decoration}
                  onSelect={(item) => setSelectedDecoration(item)}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* COLUNA LATERAL (30% - Direita): Busca, Data e Filtros */}
      <FilterSidebar
        eventDate={eventDate}
        onDateChange={setEventDate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedLetter={selectedLetter}
        onLetterChange={setSelectedLetter}
        selectedCategoryId={selectedCategoryId}
        onCategoryChange={setSelectedCategoryId}
        categories={categories}
        categoriesLoading={categoriesLoading}
        onClearFilters={handleClearFilters}
        activeFilterCount={activeFilterCount}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-40 flex max-w-md items-center gap-3 rounded-xl bg-ink py-2 pr-2 pl-4 text-sm font-bold text-white shadow-xl"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-400" aria-hidden="true" />
          <span className="py-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Fechar aviso"
            className="ml-auto flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {selectedDecoration && (
        <ReservationModal
          decoration={selectedDecoration}
          eventDate={eventDate}
          onClose={() => setSelectedDecoration(null)}
          onReserved={handleReserved}
        />
      )}
    </div>
  );
}
