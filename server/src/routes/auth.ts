import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  ADMIN_COOKIE_NAME,
  clearAuthCookie,
  getAuthCookieOptions,
  requireAdmin,
  type AdminRequest,
} from '../middleware/auth.js';
import { loginSchema } from '../schemas/validation.js';

export const authRouter = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
    },
  },
});

interface AdminDbRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
}

authRouter.post(
  '/login',
  loginRateLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const result = await pool.query<AdminDbRow>(
      'SELECT id, name, email, password_hash FROM admins WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );

    if (result.rowCount === 0) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }

    const admin = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, admin.password_hash);
    if (!passwordMatches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }

    const activityRes = await pool.query<{ last_activity_at: Date | string }>(
      'UPDATE admins SET last_activity_at = NOW() WHERE id = $1 RETURNING last_activity_at',
      [admin.id]
    );

    const lastActivityMs = activityRes.rows[0]?.last_activity_at
      ? new Date(activityRes.rows[0].last_activity_at).getTime()
      : Date.now();

    const token = jwt.sign(
      { sub: admin.id, email: admin.email },
      env.JWT_SECRET,
      { expiresIn: env.JWT_TTL_SECONDS }
    );

    const decoded = jwt.decode(token) as { exp?: number } | null;
    const expiresAtMs =
      decoded?.exp ? decoded.exp * 1000 : Date.now() + env.JWT_TTL_SECONDS * 1000;

    res.cookie(ADMIN_COOKIE_NAME, token, {
      ...getAuthCookieOptions(),
      maxAge: env.JWT_TTL_SECONDS * 1000,
    });

    res.json({
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
      },
      session: {
        expiresAt: new Date(expiresAtMs).toISOString(),
        idleExpiresAt: new Date(lastActivityMs + env.ADMIN_IDLE_TIMEOUT_MS).toISOString(),
        jwtTtlSeconds: env.JWT_TTL_SECONDS,
        idleTimeoutSeconds: Math.floor(env.ADMIN_IDLE_TIMEOUT_MS / 1000),
      },
    });
  })
);

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get(
  '/me',
  requireAdmin,
  asyncHandler(async (req: AdminRequest, res) => {
    res.json({
      admin: req.admin,
      session: req.session,
    });
  })
);
