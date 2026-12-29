import pg from 'pg';
import { env } from '../config/env.js';

// PostgreSQL DATE (OID 1082) must stay as exact 'YYYY-MM-DD' string without timezone shifts
pg.types.setTypeParser(1082, (value: string) => value);

// PostgreSQL NUMERIC (OID 1700) returned as JS number for price fields
pg.types.setTypeParser(1700, (value: string) => Number.parseFloat(value));

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});
