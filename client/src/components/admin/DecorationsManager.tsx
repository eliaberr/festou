import { useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Flame,
  Loader2,
  Plus,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { Category, Decoration, DecorationPayload } from '../../types';
import {
  ApiError,
  createAdminDecoration,
  deleteAdminDecoration,
  updateAdminDecoration,
} from '../../lib/api';
import { formatCurrencyBRL } from '../../lib/format';

interface DecorationsManagerProps {
  decorations: Decoration[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}

interface FormState {
  name: string;
  description: string;
  price: string;
  image_url: string;
  category_id: string;
  rent_rank: string;
  trend_rank: string;
  is_active: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  price: '',
  image_url: '',
  category_id: '',
  rent_rank: '',
  trend_rank: '',
  is_active: true,
};

export function DecorationsManager({
  decorations,
  categories,
  onRefresh,
}: DecorationsManagerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Decoration | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(decoration: Decoration) {
    setEditing(decoration);
    setForm({
      name: decoration.name,
      description: decoration.description,
      price: String(decoration.price),
      image_url: decoration.image_url,
      category_id: decoration.category_id ? String(decoration.category_id) : '',
      rent_rank: decoration.rent_rank !== null ? String(decoration.rent_rank) : '',
      trend_rank: decoration.trend_rank !== null ? String(decoration.trend_rank) : '',
      is_active: decoration.is_active,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload: DecorationPayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price.replace(',', '.')),
      image_url: form.image_url.trim(),
      category_id: form.category_id ? Number(form.category_id) : null,
      rent_rank: form.rent_rank ? Number(form.rent_rank) : null,
      trend_rank: form.trend_rank ? Number(form.trend_rank) : null,
      is_active: form.is_active,
    };

    try {
      if (editing) {
        await updateAdminDecoration(editing.id, payload);
      } else {
        await createAdminDecoration(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar decoração.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(decoration: Decoration) {
    const confirmed = window.confirm(
      `Excluir "${decoration.name}"? Todas as reservas vinculadas também serão removidas.`
    );
    if (!confirmed) return;

    setDeletingId(decoration.id);
    setError(null);
    try {
      await deleteAdminDecoration(decoration.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir decoração.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-ink">Catálogo de Decorações</h2>
          <p className="text-sm text-ink-muted">
            Configure valores, categorias, fotos e os rankings de aluguel e tendência usados na vitrine intercalada.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="flex min-h-[48px] items-center gap-2 rounded-xl bg-brand px-5 text-sm font-extrabold text-white shadow-sm hover:bg-brand-hover"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          Nova Decoração
        </button>
      </div>

      {error && !modalOpen && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-brand/30 bg-brand-soft p-3.5 text-sm font-semibold text-brand"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {decorations.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col gap-4 rounded-xl border bg-surface p-4 sm:flex-row ${
              item.is_active ? 'border-border-soft' : 'border-dashed border-stone-400 opacity-75'
            }`}
          >
            <img
              src={item.image_url}
              alt={item.name}
              className="h-32 w-full shrink-0 rounded-lg object-cover sm:h-28 sm:w-40"
            />
            <div className="flex flex-1 flex-col justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-ink">{item.name}</h3>
                  {!item.is_active && (
                    <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                      Inativo
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-ink-muted">
                  {item.category_name ?? 'Sem categoria'} •{' '}
                  <span className="text-ink">{formatCurrencyBRL(item.price)}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold-bg px-2 py-0.5 text-xs font-bold text-gold-ink">
                    <Trophy className="h-3 w-3 text-gold-accent" aria-hidden="true" />
                    Aluguel: {item.rent_rank !== null ? `#${item.rent_rank}` : '—'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-bg px-2 py-0.5 text-xs font-bold text-teal-ink">
                    <Flame className="h-3 w-3 text-teal-accent" aria-hidden="true" />
                    Tendência: {item.trend_rank !== null ? `#${item.trend_rank}` : '—'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-border-soft bg-canvas px-3.5 text-sm font-bold text-ink hover:bg-stone-200"
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  Editar
                </button>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => handleDelete(item)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3.5 text-sm font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
                >
                  {deletingId === item.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  Excluir
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="kiosk-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-border-soft pb-4">
              <h3 className="text-xl font-extrabold text-ink">
                {editing ? `Editar: ${editing.name}` : 'Nova Decoração'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar formulário"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-ink">Nome do tema *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Homem-Aranha"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-ink">Categoria</label>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-ink">Valor (R$) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="499.90"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-ink">
                    Rank Mais Alugado (`rent_rank`)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.rent_rank}
                    onChange={(e) => setForm({ ...form, rent_rank: e.target.value })}
                    placeholder="Ex: 1"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-ink">
                    Rank Tendência (`trend_rank`)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.trend_rank}
                    onChange={(e) => setForm({ ...form, trend_rank: e.target.value })}
                    placeholder="Ex: 1"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-ink">
                    URL da Foto (`https://...` ou `/images/...`) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="/images/themes/homem-aranha.jpg"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                  {form.image_url.trim().length > 0 && (
                    <img
                      src={form.image_url}
                      alt="Prévia da imagem"
                      className="mt-2 h-36 w-full rounded-xl border border-border-soft object-cover"
                    />
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-ink">Descrição completa</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Descreva os painéis, balões, cilindros e acessórios incluídos no kit..."
                    className="mt-1 w-full rounded-xl border-2 border-border-soft bg-canvas p-3.5 text-sm font-medium text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-border-soft bg-canvas px-4 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-5 w-5 accent-brand"
                  />
                  <span className="text-sm font-bold text-ink">
                    Exibir esta decoração na vitrine do totem
                  </span>
                </label>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-brand/30 bg-brand-soft p-3 text-sm font-semibold text-brand"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="min-h-[48px] flex-1 rounded-xl border-2 border-border-soft bg-white px-4 text-sm font-bold text-ink hover:bg-canvas"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-extrabold text-white hover:bg-brand-hover disabled:opacity-70"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Salvando...
                    </>
                  ) : (
                    <span>{editing ? 'Salvar Alterações' : 'Cadastrar Decoração'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
