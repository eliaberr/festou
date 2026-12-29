import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Flame,
  ImageOff,
  Loader2,
  Plus,
  Search,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Decoration, DecorationPayload } from '../../types';
import {
  ApiError,
  createAdminDecoration,
  deleteAdminDecoration,
  fetchNextDecorationCode,
  updateAdminDecoration,
  uploadAdminDecorationImage,
} from '../../lib/api';
import { formatCurrencyBRL } from '../../lib/format';
import { ConfirmDialog } from './ConfirmDialog';

interface DecorationsManagerProps {
  decorations: Decoration[];
  categories: Category[];
  onRefresh: () => Promise<void>;
  onAuthExpired: (code?: string) => void;
  onNotify: (message: string) => void;
}

interface FormState {
  code: string;
  name: string;
  description: string;
  price: string;
  image_url: string;
  category_id: string;
  rent_rank: string;
  trend_rank: string;
  is_active: boolean;
}

type StatusFilter = 'all' | 'active' | 'inactive';

const EMPTY_FORM: FormState = {
  code: '',
  name: '',
  description: '',
  price: '',
  image_url: '',
  category_id: '',
  rent_rank: '',
  trend_rank: '',
  is_active: true,
};

function SafeThumbnail({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src.trim()) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 bg-stone-200 text-ink-muted ${className}`}
      >
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        <span className="text-[11px] font-semibold">Sem imagem</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DecorationsManager({
  decorations,
  categories,
  onRefresh,
  onAuthExpired,
  onNotify,
}: DecorationsManagerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Decoration | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Decoration | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploadingImage) setModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, saving, uploadingImage]);

  const visibleDecorations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return decorations.filter((item) => {
      if (statusFilter === 'active' && !item.is_active) return false;
      if (statusFilter === 'inactive' && item.is_active) return false;
      if (query.length > 0) {
        const matchesName = item.name.toLowerCase().includes(query);
        const matchesCode = (item.code ?? '').toLowerCase().includes(query);
        if (!matchesName && !matchesCode) return false;
      }
      return true;
    });
  }, [decorations, searchTerm, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
    fetchNextDecorationCode()
      .then((nextCode) => {
        setForm((prev) => (prev.code === '' ? { ...prev, code: nextCode } : prev));
      })
      .catch(() => undefined);
  }

  function openEdit(decoration: Decoration) {
    setEditing(decoration);
    setForm({
      code: decoration.code ?? '',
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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Selecione uma imagem PNG, JPG ou WebP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('A imagem deve ter no máximo 5 MB.');
      return;
    }

    setUploadingImage(true);
    setError(null);
    try {
      const imageUrl = await uploadAdminDecorationImage(file);
      setForm((prev) => ({ ...prev, image_url: imageUrl }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao enviar arquivo de imagem.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.image_url.trim()) {
      setError('Envie um arquivo de imagem para a decoração antes de salvar.');
      return;
    }

    setSaving(true);
    setError(null);

    const payload: DecorationPayload = {
      code: form.code.trim() || null,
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
        onNotify(`Decoração "${payload.name}" atualizada com sucesso.`);
      } else {
        await createAdminDecoration(payload);
        onNotify(`Decoração "${payload.name}" cadastrada com sucesso.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar decoração.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteAdminDecoration(deleteTarget.id);
      onNotify(`Decoração "${deleteTarget.name}" excluída.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setDeleteTarget(null);
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir decoração.');
    } finally {
      setDeleting(false);
    }
  }

  const statusTabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'Todas' },
    { id: 'active', label: 'Ativas' },
    { id: 'inactive', label: 'Inativas' },
  ];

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

      {/* Filter bar */}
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
            placeholder="Filtrar decorações pelo nome ou código..."
            aria-label="Filtrar decorações pelo nome ou código"
            className="min-h-[48px] w-full rounded-xl border border-border-soft bg-canvas pr-4 pl-10 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          {statusTabs.map((item) => {
            const isActive = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setStatusFilter(item.id)}
                className={`min-h-[48px] rounded-xl px-4 text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-ink text-white'
                    : 'border border-border-soft bg-canvas text-ink-muted hover:bg-stone-200 hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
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

      {visibleDecorations.length === 0 ? (
        <div className="rounded-xl border border-border-soft bg-surface p-8 text-center text-sm font-medium text-ink-muted">
          Nenhuma decoração encontrada para o filtro selecionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleDecorations.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col gap-4 rounded-xl border bg-surface p-4 sm:flex-row ${
                item.is_active ? 'border-border-soft' : 'border-dashed border-stone-400 opacity-75'
              }`}
            >
              <SafeThumbnail
                src={item.image_url}
                alt={item.name}
                className="aspect-[16/10] w-full shrink-0 rounded-lg object-cover sm:w-44"
              />
              <div className="flex flex-1 flex-col justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.code && (
                      <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-extrabold text-white tabular-nums">
                        COD {item.code}
                      </span>
                    )}
                    <h3 className="text-base font-extrabold text-ink">{item.name}</h3>
                    {!item.is_active && (
                      <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                        Inativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-ink-muted">
                    {item.category_name ?? 'Sem categoria'} •{' '}
                    <span className="text-ink tabular-nums">
                      {formatCurrencyBRL(item.price)}
                    </span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold-bg px-2 py-0.5 text-xs font-bold text-gold-ink tabular-nums">
                      <Trophy className="h-3 w-3 text-gold-accent" aria-hidden="true" />
                      Aluguel: {item.rent_rank !== null ? `#${item.rent_rank}` : '—'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-bg px-2 py-0.5 text-xs font-bold text-teal-ink tabular-nums">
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
                    onClick={() => setDeleteTarget(item)}
                    className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3.5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Excluir
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="decoration-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="kiosk-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-border-soft pb-4">
              <h3 id="decoration-modal-title" className="text-xl font-extrabold text-ink">
                {editing ? `Editar: ${editing.name}` : 'Nova Decoração'}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Fechar formulário"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-60"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="dec-name" className="block text-sm font-bold text-ink">
                    Nome do tema *
                  </label>
                  <input
                    id="dec-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: Homem-Aranha"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dec-code" className="block text-sm font-bold text-ink">
                    Código do tema (COD)
                  </label>
                  <input
                    id="dec-code"
                    type="text"
                    maxLength={40}
                    pattern="[A-Za-z0-9_-]+"
                    title="Use apenas letras, números, hífen ou underline"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="Ex: 01 ou 250102"
                    className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-border-soft bg-canvas px-3.5 text-sm font-bold text-ink tabular-nums focus:border-brand focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dec-category" className="block text-sm font-bold text-ink">
                    Categoria
                  </label>
                  <select
                    id="dec-category"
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
                  <label htmlFor="dec-price" className="block text-sm font-bold text-ink">
                    Valor (R$) *
                  </label>
                  <input
                    id="dec-price"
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
                  <label htmlFor="dec-rent-rank" className="block text-sm font-bold text-ink">
                    Ranking Mais Alugado
                  </label>
                  <input
                    id="dec-rent-rank"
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
                  <label htmlFor="dec-trend-rank" className="block text-sm font-bold text-ink">
                    Ranking Tendência
                  </label>
                  <input
                    id="dec-trend-rank"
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
                  <span className="block text-sm font-bold text-ink">
                    Foto da Decoração (Upload de Arquivo) *
                  </span>
                  <input
                    ref={fileInputRef}
                    id="dec-image-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <div className="mt-1.5 flex flex-col gap-3">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-strong bg-canvas px-4 text-sm font-bold text-ink transition-colors hover:border-brand hover:bg-brand-soft/40 disabled:opacity-70"
                    >
                      {uploadingImage ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
                          <span>Enviando imagem...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-5 w-5 text-brand" aria-hidden="true" />
                          <span>
                            {form.image_url
                              ? 'Trocar imagem (enviar novo arquivo)'
                              : 'Selecionar arquivo de imagem (PNG, JPG ou WebP até 5 MB)'}
                          </span>
                        </>
                      )}
                    </button>

                    {form.image_url.trim().length > 0 && (
                      <div className="space-y-1.5">
                        <div className="relative max-w-md overflow-hidden rounded-xl border border-border-soft">
                          <SafeThumbnail
                            src={form.image_url.trim()}
                            alt="Prévia da imagem"
                            className="aspect-[16/10] w-full object-cover"
                          />
                          {form.code.trim().length > 0 &&
                            (!form.image_url.startsWith('/api/uploads/stamped/') ||
                              form.code.trim() !== (editing?.code ?? '')) && (
                              <span className="absolute bottom-3 left-3 inline-flex items-center rounded-lg bg-ink/85 px-2.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-sm tabular-nums">
                                COD {form.code.trim()}
                              </span>
                            )}
                        </div>
                        <p className="text-xs font-medium text-ink-muted">
                          Ao salvar, o selo <strong className="text-ink">COD</strong> será gravado diretamente na imagem (pronto para Totem e envio no WhatsApp/n8n).
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="dec-description" className="block text-sm font-bold text-ink">
                    Descrição completa
                  </label>
                  <textarea
                    id="dec-description"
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

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Excluir decoração?"
        description={
          deleteTarget
            ? `Tem certeza que deseja excluir "${deleteTarget.name}"? Todas as reservas vinculadas a este tema também serão removidas.`
            : ''
        }
        confirmLabel="Excluir"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
