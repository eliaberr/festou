import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  createReservationSchema,
  decorationsQuerySchema,
} from '../schemas/validation.js';
import { interleaveDecorations } from '../services/rankInterleave.js';

export const publicRouter = Router();

const reservationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message:
        'Muitas tentativas de reserva em sequência. Aguarde alguns minutos e tente novamente.',
    },
  },
});

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

interface CategoryRow {
  id: number;
  name: string;
  created_at: string;
}

interface DecorationRow {
  id: number;
  code: string | null;
  name: string;
  description: string;
  price: number;
  image_url: string;
  category_id: number | null;
  category_name: string | null;
  rent_rank: number | null;
  trend_rank: number | null;
  is_active: boolean;
  is_reserved: boolean;
  created_at: string;
}

function getTodayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

publicRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  })
);

publicRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const result = await pool.query<CategoryRow>(
      'SELECT id, name, created_at FROM categories ORDER BY name ASC'
    );
    res.json({ data: result.rows });
  })
);

publicRouter.get(
  '/decorations',
  asyncHandler(async (req, res) => {
    const parsed = decorationsQuerySchema.parse(req.query);
    const eventDate = parsed.date ?? getTodayLocalDateString();

    const params: unknown[] = [eventDate];
    const conditions: string[] = ['d.is_active = TRUE'];

    if (parsed.search && parsed.search.length > 0) {
      params.push(`%${escapeLikePattern(parsed.search)}%`);
      conditions.push(
        `(d.name ILIKE $${params.length} ESCAPE '\\' OR COALESCE(d.code, '') ILIKE $${params.length} ESCAPE '\\' OR ('COD ' || COALESCE(d.code, '')) ILIKE $${params.length} ESCAPE '\\')`
      );
    }

    if (parsed.letter && parsed.letter.length === 1) {
      params.push(`${parsed.letter}%`);
      conditions.push(`d.name ILIKE $${params.length}`);
    }

    if (parsed.categoryId !== undefined) {
      params.push(parsed.categoryId);
      conditions.push(`d.category_id = $${params.length}`);
    }

    const sql = `
      SELECT
        d.id,
        d.code,
        d.name,
        d.description,
        d.price,
        d.image_url,
        d.category_id,
        c.name AS category_name,
        d.rent_rank,
        d.trend_rank,
        d.is_active,
        d.created_at,
        EXISTS (
          SELECT 1
          FROM reservations r
          WHERE r.decoration_id = d.id
            AND r.event_date = $1::date
        ) AS is_reserved
      FROM decorations d
      LEFT JOIN categories c ON c.id = d.category_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY d.id ASC
    `;

    const result = await pool.query<DecorationRow>(sql, params);
    const interleaved = interleaveDecorations(result.rows);

    res.json({
      date: eventDate,
      total: interleaved.length,
      data: interleaved,
    });
  })
);

publicRouter.post(
  '/reservations',
  reservationRateLimiter,
  asyncHandler(async (req, res) => {
    const payload = createReservationSchema.parse(req.body);

    if (payload.event_date < getTodayLocalDateString()) {
      throw new AppError(
        422,
        'PAST_DATE_NOT_ALLOWED',
        'Não é possível reservar para uma data anterior a hoje.'
      );
    }

    const decorationCheck = await pool.query<{ id: number; name: string; is_active: boolean }>(
      'SELECT id, name, is_active FROM decorations WHERE id = $1 LIMIT 1',
      [payload.decoration_id]
    );

    if (decorationCheck.rowCount === 0 || !decorationCheck.rows[0].is_active) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada ou indisponível.');
    }

    const result = await pool.query(
      `INSERT INTO reservations (decoration_id, event_date, customer_name)
       VALUES ($1, $2::date, $3)
       RETURNING id, decoration_id, event_date, customer_name, created_at`,
      [payload.decoration_id, payload.event_date, payload.customer_name]
    );

    res.status(201).json({
      data: {
        ...result.rows[0],
        decoration_name: decorationCheck.rows[0].name,
      },
    });
  })
);
