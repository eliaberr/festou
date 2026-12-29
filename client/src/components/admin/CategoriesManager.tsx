import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Category } from '../../types';
import {
  ApiError,
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from '../../lib/api';
import { ConfirmDialog } from './ConfirmDialog';

interface CategoriesManagerProps {
  categories: Category[];
  onRefresh: () => Promise<void>;
  onAuthExpired: (code?: string) => void;
  onNotify: (message: string) => void;
}

export function CategoriesManager({
  categories,
  onRefresh,
  onAuthExpired,
  onNotify,
}: CategoriesManagerProps) {
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setError('Digite um nome válido para a categoria.');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      await createAdminCategory(trimmed);
      setNewName('');
      onNotify(`Categoria "${trimmed}" criada com sucesso.`);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao criar categoria.');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(id: number) {
    const trimmed = editingName.trim();
    if (trimmed.length < 2) {
      setError('O nome da categoria deve ter pelo menos 2 caracteres.');
      return;
    }

    setSavingId(id);
    setError(null);
    try {
      await updateAdminCategory(id, trimmed);
      setEditingId(null);
      onNotify(`Categoria atualizada para "${trimmed}".`);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar categoria.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setError(null);
    try {
      await deleteAdminCategory(deleteTarget.id);
      onNotify(`Categoria "${deleteTarget.name}" excluída.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired(err.code);
        return;
      }
      setDeleteTarget(null);
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir categoria.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-ink">Categorias e Cenários</h2>
        <p className="text-sm text-ink-muted">
          As categorias cadastradas aqui aparecem automaticamente como botões de filtro na barra lateral do totem.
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

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-xl border border-border-soft bg-surface p-4 sm:flex-row"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nova categoria (ex: Casamento, Anos 80, Fazendinha)"
          aria-label="Nome da nova categoria"
          className="min-h-[48px] flex-1 rounded-xl border-2 border-border-soft bg-canvas px-4 text-sm font-semibold text-ink focus:border-brand focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={creating}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-extrabold text-white hover:bg-brand-hover disabled:opacity-70"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          Adicionar Categoria
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-border-soft bg-surface">
        {categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            Nenhuma categoria cadastrada.
          </div>
        ) : (
          <ul className="divide-y divide-border-soft">
            {categories.map((cat) => {
              const isEditing = editingId === cat.id;
              return (
                <li
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (savingId !== cat.id) handleSaveEdit(cat.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        aria-label={`Novo nome para ${cat.name}`}
                        autoFocus
                        className="min-h-[48px] flex-1 rounded-xl border-2 border-brand bg-white px-3 text-sm font-bold text-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingId === cat.id}
                        onClick={() => handleSaveEdit(cat.id)}
                        className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-teal-accent px-4 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-border-soft bg-canvas px-3 text-ink-muted hover:text-ink"
                        aria-label="Cancelar edição"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="text-base font-bold text-ink">{cat.name}</span>
                        <span className="ml-3 rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-muted tabular-nums">
                          {cat.decoration_count ?? 0}{' '}
                          {(cat.decoration_count ?? 0) === 1 ? 'tema' : 'temas'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditingName(cat.name);
                          }}
                          className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-border-soft bg-canvas px-3.5 text-sm font-bold text-ink hover:bg-stone-200"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3.5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Excluir
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Excluir categoria?"
        description={
          deleteTarget
            ? `Deseja excluir a categoria "${deleteTarget.name}"? As decorações vinculadas ficarão sem categoria.`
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
