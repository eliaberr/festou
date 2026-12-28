import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootEnvPath = path.resolve(__dirname, '../../../.env');
const cwdEnvPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else if (fs.existsSync(cwdEnvPath)) {
  dotenv.config({ path: cwdEnvPath });
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value.trim();
}

function parsePort(raw: string, label: string): number {
  const port = Number.parseInt(raw, 10);
  if (Number.isNaN(port) || port <= 0 || port > 65535) {
    throw new Error(`${label} inválida: ${raw}`);
  }
  return port;
}

function resolveDatabaseUrl(): string {
  const directUrl = process.env.DATABASE_URL?.trim();
  if (directUrl) {
    return directUrl;
  }

  const requiredFields = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const;
  const missing = requiredFields.filter(
    (field) => !process.env[field] || process.env[field]!.trim() === ''
  );

  if (missing.length > 0) {
    throw new Error(
      `Configure DATABASE_URL ou todas as variáveis separadas do banco. Faltando: ${missing.join(', ')}`
    );
  }

  const host = process.env.DB_HOST!.trim();
  const dbPort = parsePort(process.env.DB_PORT?.trim() || '5432', 'DB_PORT');
  const dbName = encodeURIComponent(process.env.DB_NAME!.trim());
  const dbUser = encodeURIComponent(process.env.DB_USER!.trim());
  const dbPassword = encodeURIComponent(process.env.DB_PASSWORD!.trim());

  return `postgresql://${dbUser}:${dbPassword}@${host}:${dbPort}/${dbName}`;
}

const port = parsePort(process.env.PORT?.trim() || '3001', 'PORT');
const dbSsl = process.env.DB_SSL?.trim().toLowerCase() === 'true';

const jwtTtlSeconds = 6 * 60 * 60; // 6 horas
const adminIdleTimeoutMs = 60 * 60 * 1000; // 1 hora sem atualizações

export const env = {
  DATABASE_URL: resolveDatabaseUrl(),
  DB_SSL: dbSsl,
  PORT: port,
  JWT_SECRET: requiredEnv('JWT_SECRET'),
  JWT_TTL_SECONDS: jwtTtlSeconds,
  ADMIN_IDLE_TIMEOUT_MS: adminIdleTimeoutMs,
  CORS_ORIGIN: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
};
