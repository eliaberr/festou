import { Router } from 'express';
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

export const adminRouter = Router();

adminRouter.use(requireAdmin);

// ==================== DECORATIONS ====================

adminRouter.get(
  '/decorations',
  asyncHandler(async (_req, res) => {
    const result = await pool.query(`
      SELECT
        d.id,
        d.name,
        d.description,
        d.price,
        d.image_url,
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
    const result = await pool.query(
      `INSERT INTO decorations (name, description, price, image_url, category_id, rent_rank, trend_rank, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name, description, price, image_url, category_id, rent_rank, trend_rank, is_active, created_at`,
      [
        payload.name,
        payload.description,
        payload.price,
        payload.image_url,
        payload.category_id ?? null,
        payload.rent_rank ?? null,
        payload.trend_rank ?? null,
        payload.is_active,
      ]
    );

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

    const allowedFields: Array<keyof typeof payload> = [
      'name',
      'description',
      'price',
      'image_url',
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

    if (updates.length === 0) {
      throw new AppError(400, 'EMPTY_UPDATE', 'Nenhum campo informado para atualização.');
    }

    params.push(id);
    const result = await pool.query(
      `UPDATE decorations
       SET ${updates.join(', ')}
       WHERE id = $${params.length}
       RETURNING id, name, description, price, image_url, category_id, rent_rank, trend_rank, is_active, created_at`,
      params
    );

    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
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
    const result = await pool.query('DELETE FROM decorations WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Decoração não encontrada.');
    }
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
