import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ImageOff,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Decoration, Reservation } from '../../types';
import {
  ApiError,
  createAdminReservation,
  deleteAdminReservation,
} from '../../lib/api';
import { formatDateBR, getLocalDateString } from '../../lib/format';
import { ConfirmDialog } from './ConfirmDialog';

interface ReservationsManagerProps {
  reservations: Reservation[];
  decorations: Decoration[];
  onRefresh: () => Promise<void>;
  onAuthExpired: (code?: string) => void;
  onNotify: (message: string) => void;
}

function ReservationThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="flex aspect-[16/10] w-24 shrink-0 items-center justify-center rounded-lg bg-stone-200 text-ink-muted">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="aspect-[16/10] w-24 shrink-0 rounded-lg object-cover"
    />
  );
}

export function ReservationsManager({
  reservations,
  decorations,
  onRefresh,
  onAuthExpired,
  onNotify,
}: ReservationsManagerProps) {
  const [decorationId, setDecorationId] = useState<string>('');
  const [eventDate, setEventDate] = useState<string>(getLocalDateString(0));
  const [customerName, setCustomerName] = useState<string>('');
  const [filterDate, setFilterDate] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reservation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleReservations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase().replace(/^#/, '');
    return reservations.filter((r) => {
      if (filterDate && r.event_date !== filterDate) return false;
      if (query.length > 0) {
        const matchesId = String(r.id).includes(query);
        const matchesCustomer = r.customer_name.toLowerCase().includes(query);
        const matchesDecoration = (r.decoration_name ?? '').toLowerCase().includes(query);
        if (!matchesId && !matchesCustomer && !matchesDecoration) return false;
      }
      return true;
    });
  }, [reservations, filterDate, searchTerm]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!decorationId) {
      setError('Selecione uma decoração para bloquear a data.');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const created = await createAdminReservation({
        decoration_id: Number(decorationId),
        event_date: eventDate,
        customer_name: customerName.trim(),
      });
      setCustomerName('');
      onNotify(`Data bloqueada com sucesso (Reserva #${created.id}).`);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao registrar reserva.');
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteAdminReservation(deleteTarget.id);
      onNotify(
        `Reserva #${deleteTarget.id} removida e data liberada na vitrine.`
      );
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setDeleteTarget(null);
      setError(err instanceof ApiError ? err.message : 'Erro ao remover reserva.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-ink">Agenda e Bloqueio de Datas</h2>
        <p className="text-sm text-ink-muted">
          Adicione reservas ou bloqueios manuais. Datas ocupadas ficam bloqueadas imediatamente no totem em escala de cinza.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-brand/30 bg-brand-soft p-3.5 text-sm font-semibold text-brand"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Add reservation/block form */}
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-xl border border-border-soft bg-surface p-4 md:grid-cols-4"
      >
        <select
          required
          aria-label="Selecionar decoração"
          value={decorationId}
          onChange={(e) => setDecorationId(e.target.value)}
          className="min-h-[48px] rounded-xl border-2 border-border-soft bg-canvas px-3 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
        >
          <option value="">Selecione a decoração...</option>
          {decorations.map((dec) => (
            <option key={dec.id} value={dec.id}>
              {dec.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          required
          aria-label="Data do evento"
          value={eventDate}
          onChange={(e) => setEventDate(e.target.value)}
          className="min-h-[48px] rounded-xl border-2 border-border-soft bg-canvas px-3 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
        />

        <input
          type="text"
          required
          minLength={2}
          aria-label="Nome do cliente ou motivo do bloqueio"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Nome do cliente ou motivo do bloqueio"
          className="min-h-[48px] rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={creating}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-extrabold text-white hover:bg-brand-hover disabled:opacity-70"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          Bloquear Data
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border-soft bg-surface p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por código (#ID), cliente ou tema..."
            aria-label="Buscar reservas por código, cliente ou tema"
            className="min-h-[48px] w-full rounded-xl border border-border-soft bg-canvas pr-4 pl-10 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="admin-filter-date"
            className="flex items-center gap-1.5 text-sm font-bold text-ink"
          >
            <CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" />
            Data:
          </label>
          <input
            id="admin-filter-date"
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="min-h-[48px] rounded-xl border border-border-soft bg-canvas px-3 text-sm font-semibold text-ink"
          />
          {(filterDate || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setFilterDate('');
                setSearchTerm('');
              }}
              className="min-h-[48px] rounded-xl border border-border-soft bg-canvas px-4 text-sm font-bold text-ink hover:bg-stone-200"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Reservations list */}
      <div className="overflow-hidden rounded-xl border border-border-soft bg-surface">
        {visibleReservations.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            Nenhuma reserva encontrada para o filtro selecionado.
          </div>
        ) : (
          <ul className="divide-y divide-border-soft">
            {visibleReservations.map((res) => (
              <li
                key={res.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-3">
                  <ReservationThumb
                    src={res.decoration_image_url}
                    alt={res.decoration_name ?? 'Decoração'}
                  />
                  <div>
                    <div className="text-base font-extrabold text-ink">
                      {res.decoration_name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                      <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-extrabold text-white tabular-nums">
                        #{res.id}
                      </span>
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-extrabold text-brand tabular-nums">
                        {formatDateBR(res.event_date)}
                      </span>
                      <span>{res.customer_name}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(res)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Liberar Data
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Liberar data reservada?"
        description={
          deleteTarget
            ? `Remover a reserva #${deleteTarget.id} de "${deleteTarget.decoration_name}" na data ${formatDateBR(deleteTarget.event_date)}? O tema voltará a ficar disponível no totem imediatamente.`
            : ''
        }
        confirmLabel="Liberar Data"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
