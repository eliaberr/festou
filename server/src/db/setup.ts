import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { ensureStampedImagesForExistingDecorations } from '../services/imageStamp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runSetup() {
  const sqlPath = path.resolve(__dirname, '../../../database/schema_and_seed.sql');
  const sql = await fs.readFile(sqlPath, 'utf-8');
  console.log(`Executando script SQL: ${sqlPath}`);
  await pool.query(sql);
  const stampedCount = await ensureStampedImagesForExistingDecorations(pool);
  console.log(
    `Banco de dados PostgreSQL inicializado e populado com sucesso. (${stampedCount} imagens carimbadas com COD)`
  );
}

runSetup()
  .catch((err) => {
    console.error('Erro ao inicializar o banco de dados:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
