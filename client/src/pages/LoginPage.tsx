import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Loader2,
  Lock,
  PartyPopper,
} from 'lucide-react';
import { ApiError, fetchAdminSession, loginAdmin } from '../lib/api';

const REASON_MESSAGES: Record<string, string> = {
  idle: 'Sessão encerrada por inatividade (1 hora sem atualizações). Faça login novamente.',
  expired: 'Sua sessão de 6 horas expirou. Faça login novamente.',
  unauthenticated: 'Faça login como administrador para acessar o painel.',
};

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason');
  const reasonBanner = reason ? REASON_MESSAGES[reason] ?? null : null;

  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminSession()
      .then(() => {
        if (active) navigate('/admin', { replace: true });
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await loginAdmin(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Erro ao autenticar. Verifique a conexão com o servidor.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-ink-muted">
        <Loader2 className="h-9 w-9 animate-spin text-brand" aria-hidden="true" />
        <p className="mt-3 text-sm font-bold">Verificando sessão...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-5">
      <div className="w-full max-w-md rounded-2xl border border-border-soft bg-surface p-7 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
              <PartyPopper className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-ink">
                Festou <span className="text-brand">Admin</span>
              </h1>
              <p className="text-xs font-medium text-ink-muted">
                Acesso restrito ao painel administrativo
              </p>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        {reasonBanner && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-gold-accent/40 bg-gold-bg p-3.5 text-sm font-semibold text-gold-ink"
          >
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-gold-accent" aria-hidden="true" />
            <span>{reasonBanner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-bold text-ink">
              E-mail
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoFocus
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@festou.com.br"
              className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-border-soft bg-canvas px-4 text-base font-medium text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-bold text-ink">
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
              className="mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-border-soft bg-canvas px-4 text-base font-medium text-ink focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand/15"
            />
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

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-base font-extrabold text-white transition-colors hover:bg-ink/90 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Validando...</span>
              </>
            ) : (
              <span>Entrar no Painel</span>
            )}
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-canvas p-3 text-center text-xs font-medium text-ink-muted">
          Sessão JWT válida por <strong className="text-ink">6 horas</strong> ou encerrada após{' '}
          <strong className="text-ink">1 hora sem atualizações</strong>.
        </div>

        <Link
          to="/"
          className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-border-soft bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-canvas"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao Totem
        </Link>
      </div>
    </div>
  );
}
