import { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Decoration, Reservation } from '../../types';
import {
  ApiError,
  createAdminReservation,
  deleteAdminReservation,
} from '../../lib/api';
import { formatDateBR, getLocalDateString } from '../../lib/format';

interface ReservationsManagerProps {
  reservations: Reservation[];
  decorations: Decoration[];
  onRefresh: () => Promise<void>;
}

export function ReservationsManager({
  reservations,
  decorations,
  onRefresh,
}: ReservationsManagerProps) {
  const [decorationId, setDecorationId] = useState<string>('');
  const [eventDate, setEventDate] = useState<string>(getLocalDateString(0));
  const [customerName, setCustomerName] = useState<string>('');
  const [filterDate, setFilterDate] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleReservations = filterDate
    ? reservations.filter((r) => r.event_date === filterDate)
    : reservations;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!decorationId) {
      setError('Selecione uma decoração para bloquear a data.');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      await createAdminReservation({
        decoration_id: Number(decorationId),
        event_date: eventDate,
        customer_name: customerName.trim(),
      });
      setCustomerName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao registrar reserva.');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(reservation: Reservation) {
    const confirmed = window.confirm(
      `Liberar "${reservation.decoration_name}" na data ${formatDateBR(reservation.event_date)}?`
    );
    if (!confirmed) return;

    setDeletingId(reservation.id);
    setError(null);
    try {
      await deleteAdminReservation(reservation.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao remover reserva.');
    } finally {
      setDeletingId(null);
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
          value={eventDate}
          onChange={(e) => setEventDate(e.target.value)}
          className="min-h-[48px] rounded-xl border-2 border-border-soft bg-canvas px-3 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
        />

        <input
          type="text"
          required
          minLength={2}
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

      {/* Filter by date */}
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="admin-filter-date" className="flex items-center gap-1.5 text-sm font-bold text-ink">
          <CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" />
          Filtrar por data:
        </label>
        <input
          id="admin-filter-date"
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="min-h-[48px] rounded-xl border border-border-soft bg-surface px-3 text-sm font-semibold text-ink"
        />
        {filterDate && (
          <button
            type="button"
            onClick={() => setFilterDate('')}
            className="min-h-[48px] rounded-xl border border-border-soft bg-canvas px-4 text-sm font-bold text-ink hover:bg-stone-200"
          >
            Mostrar todas
          </button>
        )}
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
                  {res.decoration_image_url && (
                    <img
                      src={res.decoration_image_url}
                      alt={res.decoration_name ?? 'Decoração'}
                      className="h-14 w-20 rounded-lg object-cover"
                    />
                  )}
                  <div>
                    <div className="text-base font-extrabold text-ink">
                      {res.decoration_name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-extrabold text-brand">
                        {formatDateBR(res.event_date)}
                      </span>
                      <span>{res.customer_name}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={deletingId === res.id}
                  onClick={() => handleDelete(res)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
                >
                  {deletingId === res.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  Liberar Data
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
