import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { AppError } from './errorHandler.js';

export const ADMIN_COOKIE_NAME = 'festou_admin_token';

export interface AuthenticatedAdmin {
  id: number;
  name: string;
  email: string;
}

export interface AdminSessionInfo {
  expiresAt: string;
  idleExpiresAt: string;
}

export interface AdminRequest extends Request {
  admin?: AuthenticatedAdmin;
  session?: AdminSessionInfo;
}

interface TokenPayload {
  sub: number;
  email: string;
  exp?: number;
}

interface AdminAuthRow {
  id: number;
  name: string;
  email: string;
  last_activity_at: Date | string | null;
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions());
}

export async function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[ADMIN_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError(401, 'UNAUTHORIZED', 'Acesso restrito. Faça login como administrador.');
    }

    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as unknown as TokenPayload;
    } catch (err) {
      clearAuthCookie(res);
      if (err instanceof jwt.TokenExpiredError) {
        throw new AppError(
          401,
          'SESSION_EXPIRED',
          'Sua sessão de 6 horas expirou. Faça login novamente.'
        );
      }
      throw new AppError(401, 'UNAUTHORIZED', 'Sessão inválida. Faça login novamente.');
    }

    if (!payload || typeof payload.sub !== 'number') {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHORIZED', 'Token de autenticação inválido.');
    }

    const result = await pool.query<AdminAuthRow>(
      'SELECT id, name, email, last_activity_at FROM admins WHERE id = $1 LIMIT 1',
      [payload.sub]
    );

    if (result.rowCount === 0) {
      clearAuthCookie(res);
      throw new AppError(401, 'UNAUTHORIZED', 'Administrador não encontrado.');
    }

    const admin = result.rows[0];
    const lastActivityMs = admin.last_activity_at
      ? new Date(admin.last_activity_at).getTime()
      : 0;

    if (!lastActivityMs || Date.now() - lastActivityMs > env.ADMIN_IDLE_TIMEOUT_MS) {
      clearAuthCookie(res);
      throw new AppError(
        401,
        'SESSION_IDLE_TIMEOUT',
        'Sessão encerrada por inatividade (1 hora sem atualizações). Faça login novamente.'
      );
    }

    let effectiveLastActivityMs = lastActivityMs;

    // Atualiza o relógio de inatividade somente em operações de atualização reais (mutações)
    if (MUTATION_METHODS.has(req.method.toUpperCase())) {
      const updated = await pool.query<{ last_activity_at: Date | string }>(
        'UPDATE admins SET last_activity_at = NOW() WHERE id = $1 RETURNING last_activity_at',
        [admin.id]
      );
      if (updated.rows[0]?.last_activity_at) {
        effectiveLastActivityMs = new Date(updated.rows[0].last_activity_at).getTime();
      }
    }

    const expMs =
      typeof payload.exp === 'number'
        ? payload.exp * 1000
        : Date.now() + env.JWT_TTL_SECONDS * 1000;

    req.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
    };
    req.session = {
      expiresAt: new Date(expMs).toISOString(),
      idleExpiresAt: new Date(effectiveLastActivityMs + env.ADMIN_IDLE_TIMEOUT_MS).toISOString(),
    };

    next();
  } catch (err) {
    next(err);
  }
}
