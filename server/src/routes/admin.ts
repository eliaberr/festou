import express, { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { pool } from '../db/pool.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  adminReservationsQuerySchema,
  createCategorySchema,
  createDecorationSchema,
  createReservationSchema,
  positiveIntSchema,
  updateCategorySchema,
  updateDecorationSchema,
} from '../schemas/validation.js';
import {
  ORIGINALS_DIR,
  deleteManagedStampedFile,
  stampDecorationImage,
} from '../services/imageStamp.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

async function getNextSequentialDecorationCode(): Promise<string> {
  const result = await pool.query<{ code: string }>(
    'SELECT code FROM decorations WHERE code IS NOT NULL'
  );
  const existing = new Set(result.rows.map((r) => r.code.trim().toLowerCase()));
  let maxSeq = 0;
  for (const row of result.rows) {
    const trimmed = row.code.trim();
    if (/^\d{1,4}$/.test(trimmed)) {
      const num = Number.parseInt(trimmed, 10);
      if (num > maxSeq) maxSeq = num;
    }
  }
  let candidate = maxSeq + 1;
  while (existing.has(String(candidate).padStart(2, '0').toLowerCase())) {
    candidate += 1;
  }
  return String(candidate).padStart(2, '0');
}

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

// ==================== IMAGE UPLOAD ====================

adminRouter.post(
  '/uploads/image',
  express.raw({
    type: ['image/jpeg', 'image/png', 'image/webp'],
    limit: '5mb',
  }),
  asyncHandler(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new AppError(
        400,
        'INVALID_IMAGE',
        'Envie um arquivo de imagem válido (PNG, JPG ou WebP até 5 MB).'
      );
    }

    const ext = detectImageExtension(req.body);
    if (!ext) {
      throw new AppError(
        400,
        'UNSUPPORTED_IMAGE_FORMAT',
        'Formato de imagem inválido. Utilize apenas PNG, JPG ou WebP.'
      );
    }

    await fs.mkdir(ORIGINALS_DIR, { recursive: true });
    const filename = `theme-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.join(ORIGINALS_DIR, filename);
    await fs.writeFile(targetPath, req.body);

    res.status(201).json({
      data: {
        image_url: `/api/uploads/originals/${filename}`,
      },
    });
  })
);

// ==================== DECORATIONS ====================

adminRouter.get(
  '/decorations/next-code',
  asyncHandler(async (_req, res) => {
    const code = await getNextSequentialDecorationCode();
    res.json({ code });
  })
);

adminRouter.get(
  '/decorations',
  asyncHandler(async (_req, res) => {
    const result = await pool.query(`
      SELECT
        d.id,
        d.code,
        d.name,
        d.description,
        d.price,
        d.image_url,
        d.original_image_url,
        d.category_id,
        c.name AS category_name,
        d.rent_rank,
        d.trend_rank,
        d.is_active,
        d.created_at
      FROM decorations d
      LEFT JOIN categories c ON c.id = d.category_id
      ORDER BY COALESCE(d.rent_rank, 999999) ASC, COALESCE(d.trend_rank, 999999) ASC, d.id DESC
    `);
    res.json({ data: result.rows });
  })
);

adminRouter.post(
  '/decorations',
  asyncHandler(async (req, res) => {
    const payload = createDecorationSchema.parse(req.body);
    const resolvedCode = payload.code ?? (await getNextSequentialDecorationCode());
    const originalImageUrl = payload.image_url;
    const stampedImageUrl = await stampDecorationImage(originalImageUrl, resolvedCode);
    const createdNewStamp =
      stampedImageUrl.startsWith('/api/uploads/stamped/') &&
      stampedImageUrl !== originalImageUrl;

    let result;
    try {
      result = await pool.query(
        `INSERT INTO decorations (code, name, description, price, image_url, original_image_url, category_id, rent_rank, trend_rank, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, code, name, description, price, image_url, original_image_url, category_id, rent_rank, trend_rank, is_active, created_at`,
        [
          resolvedCode,
          payload.name,
          payload.description,
          payload.price,
          stampedImageUrl,
          originalImageUrl,
          payload.category_id ?? null,
          payload.rent_rank ?? null,
          payload.trend_rank ?? null,
          payload.is_active,
        ]
      );
    } catch (err) {
      if (createdNewStamp) {
        await deleteManagedStampedFile(stampedImageUrl).catch(() => undefined);
      }
      throw err;
    }

    const created = result.rows[0];
    let categoryName: string | null = null;
    if (created.category_id) {
      const cat = await pool.query<{ name: string }>(
        'SELECT name FROM categories WHERE id = $1 LIMIT 1',
        [created.category_id]
      );
      categoryName = cat.rows[0]?.name ?? null;
    }

    res.status(201).json({ data: { ...created, category_name: categoryName } });
  })
);

adminRouter.put(
  '/decorations/:id',
  asyncHandler(async (req, res) => {
    const id = positiveIntSchema.parse(req.params.id);
    const payload = updateDecorationSchema.parse(req.body);

    const existingRes = await pool.query<{
      id: number;
      code: string | null;
      image_url: string;
      original_image_url: string | null;
    }>(
      'SELECT id, code, image_url, original_image_url FROM decorations WHERE id = $1 LIMIT 1',
      [id]
    );

    if (existingRes.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
    }

    const existing = existingRes.rows[0];
    const hasCodeField = 'code' in payload && payload.code !== undefined;
    const hasImageField = 'image_url' in payload && payload.image_url !== undefined;

    const nextCode = hasCodeField ? (payload.code ?? null) : existing.code;
    const codeChanged = hasCodeField && nextCode !== existing.code;
    const imageChanged = hasImageField && payload.image_url !== existing.image_url;
    const nextOriginalUrl = imageChanged
      ? (payload.image_url as string)
      : (existing.original_image_url ?? existing.image_url);

    const needsRestamp =
      codeChanged ||
      imageChanged ||
      Boolean(nextCode && !existing.image_url.startsWith('/api/uploads/stamped/'));

    let nextImageUrl: string | undefined;
    let newlyStampedUrl: string | null = null;
    if (needsRestamp) {
      if (nextCode) {
        nextImageUrl = await stampDecorationImage(nextOriginalUrl, nextCode);
        if (nextImageUrl.startsWith('/api/uploads/stamped/') && nextImageUrl !== existing.image_url) {
          newlyStampedUrl = nextImageUrl;
        }
      } else {
        nextImageUrl = nextOriginalUrl;
      }
    }

    const allowedFields: Array<keyof typeof payload> = [
      'code',
      'name',
      'description',
      'price',
      'category_id',
      'rent_rank',
      'trend_rank',
      'is_active',
    ];

    const updates: string[] = [];
    const params: unknown[] = [];

    for (const field of allowedFields) {
      if (field in payload && payload[field] !== undefined) {
        params.push(payload[field]);
        updates.push(`${field} = $${params.length}`);
      }
    }

    if (needsRestamp && nextImageUrl !== undefined) {
      params.push(nextImageUrl);
      updates.push(`image_url = $${params.length}`);
      params.push(nextOriginalUrl);
      updates.push(`original_image_url = $${params.length}`);
    } else if (hasImageField && updates.length === 0) {
      throw new AppError(400, 'EMPTY_UPDATE', 'Nenhum campo informado para atualização.');
    }

    if (updates.length === 0) {
      if (newlyStampedUrl) await deleteManagedStampedFile(newlyStampedUrl);
      throw new AppError(400, 'EMPTY_UPDATE', 'Nenhum campo informado para atualização.');
    }

    params.push(id);
    let result;
    try {
      result = await pool.query(
        `UPDATE decorations
         SET ${updates.join(', ')}
         WHERE id = $${params.length}
         RETURNING id, code, name, description, price, image_url, original_image_url, category_id, rent_rank, trend_rank, is_active, created_at`,
        params
      );
    } catch (err) {
      if (newlyStampedUrl) {
        await deleteManagedStampedFile(newlyStampedUrl).catch(() => undefined);
      }
      throw err;
    }

    if (result.rowCount === 0) {
      if (newlyStampedUrl) {
        await deleteManagedStampedFile(newlyStampedUrl).catch(() => undefined);
      }
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
    }

    if (needsRestamp && nextImageUrl && existing.image_url !== nextImageUrl) {
      await deleteManagedStampedFile(existing.image_url).catch(() => undefined);
    }

    const updated = result.rows[0];
    let categoryName: string | null = null;
    if (updated.category_id) {
      const cat = await pool.query<{ name: string }>(
        'SELECT name FROM categories WHERE id = $1 LIMIT 1',
        [updated.category_id]
      );
      categoryName = cat.rows[0]?.name ?? null;
    }

    res.json({ data: { ...updated, category_name: categoryName } });
  })
);

adminRouter.delete(
  '/decorations/:id',
  asyncHandler(async (req, res) => {
    const id = positiveIntSchema.parse(req.params.id);
    const result = await pool.query<{ id: number; image_url: string }>(
      'DELETE FROM decorations WHERE id = $1 RETURNING id, image_url',
      [id]
    );
    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
    }
    await deleteManagedStampedFile(result.rows[0].image_url).catch(() => undefined);
    res.json({ deletedId: id });
  })
);

// ==================== CATEGORIES ====================

adminRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const result = await pool.query(`
      SELECT
        c.id,
        c.name,
        c.created_at,
        COUNT(d.id)::int AS decoration_count
      FROM categories c
      LEFT JOIN decorations d ON d.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    res.json({ data: result.rows });
  })
);

adminRouter.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const payload = createCategorySchema.parse(req.body);
    const result = await pool.query(
      'INSERT INTO categories (name) VALUES ($1) RETURNING id, name, created_at',
      [payload.name]
    );
    res.status(201).json({ data: { ...result.rows[0], decoration_count: 0 } });
  })
);

adminRouter.put(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = positiveIntSchema.parse(req.params.id);
    const payload = updateCategorySchema.parse(req.body);
    const result = await pool.query(
      'UPDATE categories SET name = $1 WHERE id = $2 RETURNING id, name, created_at',
      [payload.name, id]
    );
    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Categoria não encontrada.');
    }
    const countRes = await pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM decorations WHERE category_id = $1',
      [id]
    );
    res.json({
      data: { ...result.rows[0], decoration_count: countRes.rows[0]?.count ?? 0 },
    });
  })
);

adminRouter.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = positiveIntSchema.parse(req.params.id);
    const result = await pool.query('DELETE FROM categories WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Categoria não encontrada.');
    }
    res.json({ deletedId: id });
  })
);

// ==================== RESERVATIONS ====================

adminRouter.get(
  '/reservations',
  asyncHandler(async (req, res) => {
    const parsed = adminReservationsQuerySchema.parse(req.query);
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (parsed.date) {
      params.push(parsed.date);
      conditions.push(`r.event_date = $${params.length}::date`);
    }

    if (parsed.decorationId !== undefined) {
      params.push(parsed.decorationId);
      conditions.push(`r.decoration_id = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT
        r.id,
        r.decoration_id,
        d.name AS decoration_name,
        d.image_url AS decoration_image_url,
        r.event_date,
        r.customer_name,
        r.created_at
      FROM reservations r
      JOIN decorations d ON d.id = r.decoration_id
      ${whereClause}
      ORDER BY r.event_date ASC, r.created_at DESC`,
      params
    );

    res.json({ data: result.rows });
  })
);

adminRouter.post(
  '/reservations',
  asyncHandler(async (req, res) => {
    const payload = createReservationSchema.parse(req.body);
    const decCheck = await pool.query<{ id: number; name: string; image_url: string }>(
      'SELECT id, name, image_url FROM decorations WHERE id = $1 LIMIT 1',
      [payload.decoration_id]
    );
    if (decCheck.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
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
        decoration_name: decCheck.rows[0].name,
        decoration_image_url: decCheck.rows[0].image_url,
      },
    });
  })
);

adminRouter.delete(
  '/reservations/:id',
  asyncHandler(async (req, res) => {
    const id = positiveIntSchema.parse(req.params.id);
    const result = await pool.query('DELETE FROM reservations WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Reserva não encontrada.');
    }
    res.json({ deletedId: id });
  })
);
