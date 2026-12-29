import { useEffect, useState } from 'react';
import { CalendarX2, CheckCircle2, Flame, ImageOff, Trophy } from 'lucide-react';
import type { Decoration } from '../types';
import { formatCurrencyBRL } from '../lib/format';

interface DecorationCardProps {
  decoration: Decoration;
  onSelect: (decoration: Decoration) => void;
}

export function DecorationCard({ decoration, onSelect }: DecorationCardProps) {
  const [imageError, setImageError] = useState(false);
  const isReserved = Boolean(decoration.is_reserved);

  useEffect(() => {
    setImageError(false);
  }, [decoration.image_url]);

  return (
    <button
      type="button"
      disabled={isReserved}
      aria-disabled={isReserved}
      onClick={() => {
        if (!isReserved) onSelect(decoration);
      }}
      className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/30 ${
        isReserved
          ? 'cursor-not-allowed border-border-strong bg-surface/80'
          : 'cursor-pointer border-border-soft bg-surface shadow-sm hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md active:translate-y-0 active:scale-[0.99]'
      }`}
    >
      {/* Image area */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-200">
        {imageError ? (
          <div
            className={`flex h-full w-full flex-col items-center justify-center gap-2 text-ink-muted ${
              isReserved ? 'grayscale opacity-60' : ''
            }`}
          >
            <ImageOff className="h-9 w-9" aria-hidden="true" />
            <span className="text-xs font-medium">Imagem indisponível</span>
          </div>
        ) : (
          <img
            src={decoration.image_url}
            alt={decoration.name}
            loading="lazy"
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              isReserved ? 'grayscale opacity-55' : 'group-hover:scale-[1.03]'
            }`}
          />
        )}

        {/* Top badges */}
        <div
          className={`pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center gap-2 ${
            isReserved ? 'grayscale opacity-60' : ''
          }`}
        >
          {decoration.category_name && (
            <span className="inline-flex items-center rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-ink shadow-sm backdrop-blur-sm">
              {decoration.category_name}
            </span>
          )}
          {decoration.rent_rank !== null && decoration.rent_rank <= 3 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-bg px-2.5 py-1 text-xs font-bold text-gold-ink shadow-sm">
              <Trophy className="h-3.5 w-3.5 text-gold-accent" aria-hidden="true" />
              #{decoration.rent_rank} Mais Alugado
            </span>
          )}
          {decoration.trend_rank !== null && decoration.trend_rank <= 3 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-bg px-2.5 py-1 text-xs font-bold text-teal-ink shadow-sm">
              <Flame className="h-3.5 w-3.5 text-teal-accent" aria-hidden="true" />
              Em Alta #{decoration.trend_rank}
            </span>
          )}
        </div>

        {/* Bottom-left code badge (fallback apenas se a imagem ainda não estiver carimbada nos pixels) */}
        {decoration.code && !decoration.image_url.startsWith('/api/uploads/stamped/') && (
          <div
            className={`pointer-events-none absolute bottom-3 left-3 ${
              isReserved ? 'grayscale opacity-60' : ''
            }`}
          >
            <span className="inline-flex items-center rounded-lg bg-ink/85 px-2.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-sm backdrop-blur-sm tabular-nums">
              COD {decoration.code}
            </span>
          </div>
        )}

        {/* High-contrast unavailable ribbon */}
        {isReserved && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/40">
            <div className="flex w-full items-center justify-center gap-2 bg-brand px-4 py-3 text-center text-sm font-extrabold tracking-wide text-white uppercase shadow-md">
              <CalendarX2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Indisponível nesta data</span>
            </div>
          </div>
        )}
      </div>

      {/* Card body */}
      <div
        className={`flex flex-1 flex-col gap-3 p-4 ${
          isReserved ? 'grayscale opacity-65' : ''
        }`}
      >
        <div className="flex-1">
          <h3 className="text-lg font-extrabold leading-snug text-ink">
            {decoration.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {decoration.description}
          </p>
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-border-soft pt-3">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Kit completo
            </span>
            <span className="text-xl font-extrabold text-ink tabular-nums">
              {formatCurrencyBRL(decoration.price)}
            </span>
          </div>

          {isReserved ? (
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-stone-200 px-3 py-1.5 text-xs font-bold text-stone-700">
              <CalendarX2 className="h-4 w-4" aria-hidden="true" />
              Já reservado
            </span>
          ) : (
            <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white transition-colors group-hover:bg-brand-hover">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Escolher
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
