import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';

import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { ADMIN_COOKIE_NAME } from './middleware/auth.js';

const app = createApp();

function localDatePlus(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

describe('Totem Festou API (PostgreSQL real)', () => {
  const createdReservationIds: number[] = [];
  const createdDecorationIds: number[] = [];
  const createdCategoryIds: number[] = [];

  afterAll(async () => {
    if (createdReservationIds.length > 0) {
      await pool.query('DELETE FROM reservations WHERE id = ANY($1::int[])', [
        createdReservationIds,
      ]);
    }
    if (createdDecorationIds.length > 0) {
      await pool.query('DELETE FROM decorations WHERE id = ANY($1::int[])', [
        createdDecorationIds,
      ]);
    }
    if (createdCategoryIds.length > 0) {
      await pool.query('DELETE FROM categories WHERE id = ANY($1::int[])', [
        createdCategoryIds,
      ]);
    }
    await pool.end();
  });

  it('GET /api/health returns ok and connected database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('GET /api/categories returns dynamic categories from PostgreSQL', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(6);
    expect(res.body.data.some((c: { name: string }) => c.name === 'Heróis')).toBe(true);
  });

  it('GET /api/decorations returns interleaved order with zero duplicates', async () => {
    const res = await request(app).get('/api/decorations');
    expect(res.status).toBe(200);
    const items = res.body.data as Array<{
      id: number;
      name: string;
      rent_rank: number | null;
      trend_rank: number | null;
      is_reserved: boolean;
    }>;
    expect(items.length).toBeGreaterThanOrEqual(10);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);

    // 1st must be rent_rank=1 (Homem-Aranha), 2nd trend_rank=1 (Chá de Bebê Ursinho), 3rd rent_rank=2 (Princesas Disney)
    expect(items[0].name).toBe('Homem-Aranha');
    expect(items[1].name).toBe('Chá de Bebê Ursinho');
    expect(items[2].name).toBe('Princesas Disney');
  });

  it('GET /api/decorations supports ILIKE instant search ("hom" and "ara")', async () => {
    const homRes = await request(app).get('/api/decorations?search=hom');
    expect(homRes.status).toBe(200);
    expect(homRes.body.data.some((d: { name: string }) => d.name === 'Homem-Aranha')).toBe(true);

    const araRes = await request(app).get('/api/decorations?search=ara');
    expect(araRes.status).toBe(200);
    expect(araRes.body.data.some((d: { name: string }) => d.name === 'Homem-Aranha')).toBe(true);
  });

  it('GET /api/decorations supports A-Z letter filter and category filter', async () => {
    const letterRes = await request(app).get('/api/decorations?letter=P');
    expect(letterRes.status).toBe(200);
    expect(letterRes.body.data.length).toBeGreaterThan(0);
    for (const d of letterRes.body.data) {
      expect(d.name.toUpperCase().startsWith('P')).toBe(true);
    }

    const cats = await request(app).get('/api/categories');
    const herois = cats.body.data.find((c: { name: string }) => c.name === 'Heróis');
    const catRes = await request(app).get(`/api/decorations?categoryId=${herois.id}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.length).toBeGreaterThanOrEqual(2);
    for (const d of catRes.body.data) {
      expect(d.category_id).toBe(herois.id);
    }
  });

  it('GET /api/decorations returns accurate is_reserved flags for seeded dates', async () => {
    const today = localDatePlus(0);
    const res = await request(app).get(`/api/decorations?date=${today}`);
    expect(res.status).toBe(200);
    const princess = res.body.data.find((d: { name: string }) => d.name === 'Princesas Disney');
    const spider = res.body.data.find((d: { name: string }) => d.name === 'Homem-Aranha');
    expect(princess.is_reserved).toBe(true);
    expect(spider.is_reserved).toBe(false);
  });

  it('POST /api/reservations creates booking, flips is_reserved, and rejects duplicate with 409', async () => {
    const testDate = localDatePlus(95);
    const decRes = await request(app).get(`/api/decorations?date=${testDate}&search=Jardim`);
    const jardim = decRes.body.data.find((d: { name: string }) => d.name === 'Jardim Encantado');
    expect(jardim).toBeDefined();
    expect(jardim.is_reserved).toBe(false);

    const createRes = await request(app).post('/api/reservations').send({
      decoration_id: jardim.id,
      event_date: testDate,
      customer_name: 'Cliente Teste Integracao',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.event_date).toBe(testDate);
    createdReservationIds.push(createRes.body.data.id);

    const afterRes = await request(app).get(`/api/decorations?date=${testDate}&search=Jardim`);
    const jardimAfter = afterRes.body.data.find((d: { id: number }) => d.id === jardim.id);
    expect(jardimAfter.is_reserved).toBe(true);

    const dupRes = await request(app).post('/api/reservations').send({
      decoration_id: jardim.id,
      event_date: testDate,
      customer_name: 'Outro Cliente',
    });
    expect(dupRes.status).toBe(409);
  });

  it('Admin auth & CRUD protect endpoints and persist real changes in PostgreSQL', async () => {
    const unauth = await request(app).get('/api/admin/decorations');
    expect(unauth.status).toBe(401);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@festou.com.br',
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'admin@festou.com.br',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.admin.email).toBe('admin@festou.com.br');
    expect(loginRes.body.admin.password_hash).toBeUndefined();

    // Category CRUD
    const catName = `Categoria Teste ${Date.now()}`;
    const catCreate = await agent.post('/api/admin/categories').send({ name: catName });
    expect(catCreate.status).toBe(201);
    const catId = catCreate.body.data.id;
    createdCategoryIds.push(catId);

    const catUpdate = await agent
      .put(`/api/admin/categories/${catId}`)
      .send({ name: `${catName} Edit` });
    expect(catUpdate.status).toBe(200);
    expect(catUpdate.body.data.name).toBe(`${catName} Edit`);

    // Decoration CRUD
    const decCreate = await agent.post('/api/admin/decorations').send({
      name: `Tema Teste ${Date.now()}`,
      description: 'Descrição de teste automatizado',
      price: 399.5,
      image_url: '/images/themes/homem-aranha.jpg',
      category_id: catId,
      rent_rank: 50,
      trend_rank: 51,
      is_active: true,
    });
    expect(decCreate.status).toBe(201);
    const decId = decCreate.body.data.id;
    createdDecorationIds.push(decId);

    const decUpdate = await agent
      .put(`/api/admin/decorations/${decId}`)
      .send({ price: 410.0, is_active: false });
    expect(decUpdate.status).toBe(200);
    expect(decUpdate.body.data.price).toBe(410);
    expect(decUpdate.body.data.is_active).toBe(false);

    // Admin reservation CRUD
    const adminResDate = localDatePlus(110);
    const rCreate = await agent.post('/api/admin/reservations').send({
      decoration_id: decId,
      event_date: adminResDate,
      customer_name: 'Bloqueio Admin Teste',
    });
    expect(rCreate.status).toBe(201);
    const rId = rCreate.body.data.id;

    const rList = await agent.get(`/api/admin/reservations?decorationId=${decId}`);
    expect(rList.status).toBe(200);
    expect(rList.body.data.some((r: { id: number }) => r.id === rId)).toBe(true);

    const rDel = await agent.delete(`/api/admin/reservations/${rId}`);
    expect(rDel.status).toBe(200);

    const decDel = await agent.delete(`/api/admin/decorations/${decId}`);
    expect(decDel.status).toBe(200);

    const catDel = await agent.delete(`/api/admin/categories/${catId}`);
    expect(catDel.status).toBe(200);
  });

  it('Enforces 6h JWT expiration and 1h inactivity expulsion without resetting on GET /auth/me', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'admin@festou.com.br',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.session).toBeDefined();

    const adminId = loginRes.body.admin.id as number;
    const jwtDeltaMs = new Date(loginRes.body.session.expiresAt).getTime() - Date.now();
    const idleDeltaMs = new Date(loginRes.body.session.idleExpiresAt).getTime() - Date.now();

    // JWT ~6h e inatividade ~1h
    expect(jwtDeltaMs).toBeGreaterThan(5.9 * 60 * 60 * 1000);
    expect(jwtDeltaMs).toBeLessThanOrEqual(6.01 * 60 * 60 * 1000);
    expect(idleDeltaMs).toBeGreaterThan(59 * 60 * 1000);
    expect(idleDeltaMs).toBeLessThanOrEqual(60.1 * 60 * 1000);

    // Coloca última atividade em 30 minutos atrás e verifica que GET /api/auth/me NÃO reseta o relógio
    await pool.query(
      `UPDATE admins SET last_activity_at = NOW() - INTERVAL '30 minutes' WHERE id = $1`,
      [adminId]
    );
    const beforeMe = await pool.query<{ last_activity_at: Date }>(
      'SELECT last_activity_at FROM admins WHERE id = $1',
      [adminId]
    );

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);

    const afterMe = await pool.query<{ last_activity_at: Date }>(
      'SELECT last_activity_at FROM admins WHERE id = $1',
      [adminId]
    );
    expect(afterMe.rows[0].last_activity_at.getTime()).toBe(
      beforeMe.rows[0].last_activity_at.getTime()
    );

    // Uma atualização real (mutação) DEVE renovar last_activity_at
    const tempCatName = `Cat Activity ${Date.now()}`;
    const mutRes = await agent.post('/api/admin/categories').send({ name: tempCatName });
    expect(mutRes.status).toBe(201);
    const tempCatId = mutRes.body.data.id as number;
    createdCategoryIds.push(tempCatId);

    const afterMut = await pool.query<{ last_activity_at: Date }>(
      'SELECT last_activity_at FROM admins WHERE id = $1',
      [adminId]
    );
    expect(afterMut.rows[0].last_activity_at.getTime()).toBeGreaterThan(
      beforeMe.rows[0].last_activity_at.getTime()
    );
    await agent.delete(`/api/admin/categories/${tempCatId}`);

    // Simula 61 minutos sem atualizações -> deve expulsar com 401 SESSION_IDLE_TIMEOUT
    await pool.query(
      `UPDATE admins SET last_activity_at = NOW() - INTERVAL '61 minutes' WHERE id = $1`,
      [adminId]
    );
    const idleMe = await agent.get('/api/auth/me');
    expect(idleMe.status).toBe(401);
    expect(idleMe.body.error.code).toBe('SESSION_IDLE_TIMEOUT');

    const idleAdmin = await agent.get('/api/admin/decorations');
    expect(idleAdmin.status).toBe(401);

    // Token JWT expirado -> deve expulsar com 401 SESSION_EXPIRED
    const expiredToken = jwt.sign(
      { sub: adminId, email: 'admin@festou.com.br' },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${ADMIN_COOKIE_NAME}=${expiredToken}`);
    expect(expRes.status).toBe(401);
    expect(expRes.body.error.code).toBe('SESSION_EXPIRED');

    // Restaura last_activity_at para não deixar o banco com data antiga
    await pool.query('UPDATE admins SET last_activity_at = NOW() WHERE id = $1', [adminId]);
  });
});
