import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  ImageOff,
  Loader2,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import type { Decoration, Reservation } from '../types';
import { ApiError, createReservation } from '../lib/api';
import { formatCurrencyBRL, formatDateBR } from '../lib/format';

interface ReservationModalProps {
  decoration: Decoration;
  eventDate: string;
  onClose: () => void;
  onReserved: (reservation: Reservation, decorationName: string) => void;
}

export function ReservationModal({
  decoration,
  eventDate,
  onClose,
  onReserved,
}: ReservationModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);
  const [imageError, setImageError] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setImageError(false);
  }, [decoration.image_url]);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customerName.trim();
    if (trimmed.length < 2) {
      setError('Digite seu nome completo (mínimo 2 caracteres).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createReservation({
        decoration_id: decoration.id,
        event_date: eventDate,
        customer_name: trimmed,
      });
      setConfirmedReservation(created);
      onReserved(created, decoration.name);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Não foi possível confirmar a reserva agora. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reservation-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="kiosk-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface shadow-2xl">
        {/* Hero image header */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-200">
          {imageError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-muted">
              <ImageOff className="h-10 w-10" aria-hidden="true" />
              <span className="text-sm font-medium">Imagem indisponível</span>
            </div>
          ) : (
            <img
              src={decoration.image_url}
              alt={decoration.name}
              onError={() => setImageError(true)}
              className="h-full w-full object-cover"
            />
          )}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="absolute top-3 right-3 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/95 text-ink shadow-md hover:bg-white"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>

          <div className="pointer-events-none absolute top-3 left-3 right-16 flex flex-wrap gap-2">
            {decoration.category_name && (
              <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-ink shadow-sm">
                {decoration.category_name}
              </span>
            )}
            {decoration.rent_rank !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gold-bg px-3 py-1 text-xs font-extrabold text-gold-ink shadow-sm">
                <Trophy className="h-3.5 w-3.5 text-gold-accent" aria-hidden="true" />
                Ranking Aluguel #{decoration.rent_rank}
              </span>
            )}
            {decoration.trend_rank !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-bg px-3 py-1 text-xs font-extrabold text-teal-ink shadow-sm">
                <Flame className="h-3.5 w-3.5 text-teal-accent" aria-hidden="true" />
                Tendência #{decoration.trend_rank}
              </span>
            )}
          </div>

          {decoration.code && !decoration.image_url.startsWith('/api/uploads/stamped/') && (
            <div className="pointer-events-none absolute bottom-3 left-3">
              <span className="inline-flex items-center rounded-lg bg-ink/85 px-2.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-sm backdrop-blur-sm tabular-nums">
                COD {decoration.code}
              </span>
            </div>
          )}
        </div>

        <div className="p-6">
          {confirmedReservation ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-bg text-teal-accent">
                <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-ink">
                Reserva Confirmada!
              </h2>
              <div className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-brand/30 bg-brand-soft px-5 py-2.5 text-lg font-extrabold text-brand tabular-nums">
                <Ticket className="h-5 w-5" aria-hidden="true" />
                <span>Código da Reserva: #{confirmedReservation.id}</span>
              </div>
              <p className="mt-3 text-base text-ink-muted">
                O kit <strong className="text-ink">{decoration.name}</strong> foi reservado
                para <strong className="text-ink">{confirmedReservation.customer_name}</strong> no
                dia <strong className="text-ink">{formatDateBR(confirmedReservation.event_date)}</strong>.
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                Apresente este código no balcão da loja Festou. A data já está bloqueada automaticamente na vitrine do totem.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 min-h-[52px] w-full rounded-xl bg-ink px-6 text-base font-extrabold text-white hover:bg-ink/90"
              >
                Voltar para a Vitrine
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2
                    id="reservation-modal-title"
                    className="text-2xl font-extrabold text-ink"
                  >
                    {decoration.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-teal-bg px-3 py-1 text-sm font-bold text-teal-ink">
                      <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                      Disponível para {formatDateBR(eventDate)}
                    </div>
                    {decoration.code && (
                      <span className="inline-flex items-center rounded-lg bg-ink px-3 py-1 text-sm font-extrabold text-white tabular-nums">
                        COD {decoration.code}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span className="block text-xs font-semibold uppercase text-ink-muted">
                    Valor do kit
                  </span>
                  <span className="text-3xl font-extrabold text-brand tabular-nums">
                    {formatCurrencyBRL(decoration.price)}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                {decoration.description}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-border-soft pt-5">
                <div>
                  <label
                    htmlFor="customer-name-input"
                    className="block text-sm font-extrabold text-ink"
                  >
                    Seu nome completo para reserva
                  </label>
                  <input
                    id="customer-name-input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Maria Clara Oliveira"
                    className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-border-soft bg-canvas px-4 text-base font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-soft p-3.5 text-sm font-semibold text-brand"
                  >
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="min-h-[52px] flex-1 rounded-xl border-2 border-border-soft bg-white px-5 text-base font-bold text-ink hover:bg-canvas disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[52px] flex-[2] items-center justify-center gap-2 rounded-xl bg-brand px-6 text-base font-extrabold text-white shadow-sm hover:bg-brand-hover disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        <span>Confirmando...</span>
                      </>
                    ) : (
                      <span>Confirmar Reserva ({formatDateBR(eventDate)})</span>
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
