import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import type { AdminSessionInfo, AdminUser } from '../types';
import { ApiError, fetchAdminSession } from '../lib/api';
import { AdminPanel } from '../components/admin/AdminPanel';

function mapAuthCodeToReason(code?: string): 'idle' | 'expired' | 'unauthenticated' {
  if (code === 'SESSION_IDLE_TIMEOUT') return 'idle';
  if (code === 'SESSION_EXPIRED') return 'expired';
  return 'unauthenticated';
}

export function AdminPage() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [session, setSession] = useState<AdminSessionInfo | null>(null);
  const [checking, setChecking] = useState(true);

  const redirectToLogin = useCallback(
    (code?: string) => {
      const reason = mapAuthCodeToReason(code);
      navigate(`/login?reason=${reason}`, { replace: true });
    },
    [navigate]
  );

  const verifySession = useCallback(async () => {
    try {
      const data = await fetchAdminSession();
      setAdmin(data.admin);
      setSession(data.session);
      setChecking(false);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      redirectToLogin(code);
    }
  }, [redirectToLogin]);

  // Verificação imediata ao entrar em /admin
  useEffect(() => {
    verifySession();
  }, [verifySession]);

  // Verificação periódica a cada 30 segundos (não reseta o relógio de inatividade no servidor)
  useEffect(() => {
    if (!admin) return;
    const interval = window.setInterval(() => {
      verifySession();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [admin, verifySession]);

  // Temporizador exato para expulsar no instante em que atingir 6h JWT ou 1h de inatividade
  useEffect(() => {
    if (!session) return;
    const jwtExpMs = new Date(session.expiresAt).getTime();
    const idleExpMs = new Date(session.idleExpiresAt).getTime();
    const nextExpMs = Math.min(jwtExpMs, idleExpMs);
    const remainingMs = nextExpMs - Date.now();
    const reasonCode = idleExpMs <= jwtExpMs ? 'SESSION_IDLE_TIMEOUT' : 'SESSION_EXPIRED';

    if (remainingMs <= 0) {
      redirectToLogin(reasonCode);
      return;
    }

    const timer = window.setTimeout(() => {
      redirectToLogin(reasonCode);
    }, remainingMs + 250);

    return () => window.clearTimeout(timer);
  }, [session, redirectToLogin]);

  if (checking || !admin || !session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-ink-muted">
        <Loader2 className="h-9 w-9 animate-spin text-brand" aria-hidden="true" />
        <p className="mt-3 text-sm font-bold">Validando acesso administrativo...</p>
      </div>
    );
  }

  return (
    <AdminPanel
      admin={admin}
      session={session}
      onClose={() => navigate('/')}
      onLoggedOut={() => navigate('/login', { replace: true })}
      onAuthExpired={redirectToLogin}
      onSessionRefresh={verifySession}
    />
  );
}
