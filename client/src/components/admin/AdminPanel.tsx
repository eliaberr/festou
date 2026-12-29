import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  LogOut,
  Palette,
  X,
} from 'lucide-react';
import type {
  AdminSessionInfo,
  AdminUser,
  Category,
  Decoration,
  Reservation,
} from '../../types';
import {
  ApiError,
  fetchAdminCategories,
  fetchAdminDecorations,
  fetchAdminReservations,
  logoutAdmin,
} from '../../lib/api';
import { DecorationsManager } from './DecorationsManager';
import { CategoriesManager } from './CategoriesManager';
import { ReservationsManager } from './ReservationsManager';

type AdminTab = 'decorations' | 'categories' | 'reservations';

interface AdminPanelProps {
  admin: AdminUser;
  session: AdminSessionInfo;
  onClose: () => void;
  onLoggedOut: () => void;
  onAuthExpired: (code?: string) => void;
  onSessionRefresh: () => Promise<void>;
}

function formatRemaining(targetIso: string): string {
  const diffMs = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const totalMinutes = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m`;
  return `${mins} min`;
}

export function AdminPanel({
  admin,
  session,
  onClose,
  onLoggedOut,
  onAuthExpired,
  onSessionRefresh,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('decorations');
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Atualiza rótulo visual de tempo restante a cada 30 segundos
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleNotify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [decData, catData, resData] = await Promise.all([
        fetchAdminDecorations(),
        fetchAdminCategories(),
        fetchAdminReservations(),
      ]);
      setDecorations(decData);
      setCategories(catData);
      setReservations(resData);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : 'Erro ao carregar dados do painel administrativo.'
      );
    } finally {
      setLoading(false);
    }
  }, [onAuthExpired]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRefresh() {
    await Promise.all([loadAll(), onSessionRefresh()]);
  }

  async function handleLogout() {
    try {
      await logoutAdmin();
    } finally {
      onLoggedOut();
    }
  }

  const tabs: Array<{ id: AdminTab; label: string; count: number; icon: typeof Palette }> = [
    { id: 'decorations', label: 'Decorações', count: decorations.length, icon: Palette },
    { id: 'categories', label: 'Categorias', count: categories.length, icon: Layers },
    { id: 'reservations', label: 'Reservas / Agenda', count: reservations.length, icon: CalendarDays },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-soft bg-surface px-6 py-4 shadow-xs">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-border-soft bg-canvas px-4 text-sm font-extrabold text-ink hover:bg-stone-200"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao Totem
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-ink">
              Painel Administrativo Festou
            </h1>
            <p className="text-xs font-medium text-ink-muted">
              Conectado como <strong className="text-ink">{admin.name}</strong> ({admin.email})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            title="Tempo restante antes da expiração automática"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-gold-accent/40 bg-gold-bg px-3.5 text-xs font-bold text-gold-ink tabular-nums"
          >
            <Clock className="h-4 w-4 text-gold-accent" aria-hidden="true" />
            <span>
              Inatividade: {formatRemaining(session.idleExpiresAt)} • JWT:{' '}
              {formatRemaining(session.expiresAt)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sair
          </button>
        </div>
      </header>

      <nav
        aria-label="Seções administrativas"
        className="flex flex-wrap gap-2 border-b border-border-soft bg-surface px-6 py-3"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-extrabold transition-colors ${
                isActive
                  ? 'bg-ink text-white shadow-xs'
                  : 'bg-canvas text-ink-muted hover:bg-stone-200 hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
              <span
                className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                  isActive ? 'bg-brand text-white' : 'bg-white text-ink'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      <main className="kiosk-scroll flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-6xl">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-ink-muted">
              <Loader2 className="h-9 w-9 animate-spin text-brand" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold">Carregando dados do PostgreSQL...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-2xl border border-brand/30 bg-brand-soft p-8 text-center"
            >
              <AlertCircle className="h-8 w-8 text-brand" aria-hidden="true" />
              <p className="text-base font-bold text-brand">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  loadAll();
                }}
                className="min-h-[48px] rounded-xl bg-brand px-5 text-sm font-extrabold text-white hover:bg-brand-hover"
              >
                Tentar Novamente
              </button>
            </div>
          ) : (
            <>
              {tab === 'decorations' && (
                <DecorationsManager
                  decorations={decorations}
                  categories={categories}
                  onRefresh={handleRefresh}
                  onAuthExpired={onAuthExpired}
                  onNotify={handleNotify}
                />
              )}
              {tab === 'categories' && (
                <CategoriesManager
                  categories={categories}
                  onRefresh={handleRefresh}
                  onAuthExpired={onAuthExpired}
                  onNotify={handleNotify}
                />
              )}
              {tab === 'reservations' && (
                <ReservationsManager
                  reservations={reservations}
                  decorations={decorations}
                  onRefresh={handleRefresh}
                  onAuthExpired={onAuthExpired}
                  onNotify={handleNotify}
                />
              )}
            </>
          )}
        </div>
      </main>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl bg-ink py-2 pr-2 pl-4 text-sm font-bold text-white shadow-xl"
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
    </div>
  );
}
