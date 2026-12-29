import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');
export const ORIGINALS_DIR = path.join(UPLOADS_ROOT, 'originals');
export const STAMPED_DIR = path.join(UPLOADS_ROOT, 'stamped');
export const CLIENT_IMAGES_DIR = path.resolve(__dirname, '../../../client/public/images');

export const STAMP_IMAGE_WIDTH = 1280;
export const STAMP_IMAGE_HEIGHT = 800;

const API_UPLOADS_PREFIX = '/api/uploads/';
const STAMPED_PREFIX = '/api/uploads/stamped/';
const CLIENT_IMAGES_PREFIX = '/images/';

function isInsideDir(targetPath: string, baseDir: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return (
    resolvedTarget === resolvedBase ||
    resolvedTarget.startsWith(resolvedBase + path.sep)
  );
}

/**
 * Resolve apenas caminhos locais gerenciados pelo servidor ou imagens do cliente.
 * Retorna null para URLs externas http(s):// (evita SSRF).
 */
export function resolveLocalImagePath(imageUrl: string): string | null {
  if (imageUrl.startsWith(API_UPLOADS_PREFIX)) {
    const rel = imageUrl.slice(API_UPLOADS_PREFIX.length);
    if (!rel || rel.includes('..')) return null;
    const target = path.resolve(UPLOADS_ROOT, rel);
    return isInsideDir(target, UPLOADS_ROOT) ? target : null;
  }

  if (imageUrl.startsWith(CLIENT_IMAGES_PREFIX)) {
    const rel = imageUrl.slice(CLIENT_IMAGES_PREFIX.length);
    if (!rel || rel.includes('..')) return null;
    const target = path.resolve(CLIENT_IMAGES_DIR, rel);
    return isInsideDir(target, CLIENT_IMAGES_DIR) ? target : null;
  }

  return null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeCodeForFilename(code: string): string {
  const cleaned = code.trim().replace(/[^A-Za-z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 40) : 'item';
}

function buildCodeBadgeSvg(label: string): { svg: Buffer; left: number; top: number } {
  const fontSize = 42;
  const padX = 30;
  const badgeH = 76;
  const marginLeft = 32;
  const marginBottom = 28;
  const estimatedTextW = Math.round(label.length * fontSize * 0.64);
  const badgeW = Math.min(
    STAMP_IMAGE_WIDTH - marginLeft * 2,
    Math.max(180, estimatedTextW + padX * 2)
  );

  const left = marginLeft;
  const top = STAMP_IMAGE_HEIGHT - badgeH - marginBottom;
  const rx = 16;
  const strokeWidth = 2;
  const inset = strokeWidth / 2;
  const textContent = escapeXml(label);

  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${badgeW}" height="${badgeH}" viewBox="0 0 ${badgeW} ${badgeH}">
  <rect x="${inset}" y="${inset}" width="${badgeW - strokeWidth}" height="${badgeH - strokeWidth}" rx="${rx}" ry="${rx}" fill="#1A1A2E" fill-opacity="0.88" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="${strokeWidth}" />
  <text x="${badgeW / 2}" y="${badgeH / 2}" fill="#FFFFFF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="800" text-anchor="middle" dominant-baseline="central" letter-spacing="0.5">${textContent}</text>
</svg>`;

  return {
    svg: Buffer.from(svgStr),
    left,
    top,
  };
}

/**
 * Normaliza a imagem para exatamente 1280×800 (16:10) e grava o selo
 * "COD <código>" com tamanho e margem idênticos no canto inferior esquerdo.
 * Preserva sempre o arquivo de origem intacto e gera uma nova versão em uploads/stamped/.
 */
export async function stampDecorationImage(
  sourceUrl: string,
  code: string | null
): Promise<string> {
  const trimmedCode = code?.trim() ?? '';
  if (!trimmedCode) {
    return sourceUrl;
  }

  const sourcePath = resolveLocalImagePath(sourceUrl);
  if (!sourcePath || !fsSync.existsSync(sourcePath)) {
    return sourceUrl;
  }

  const sourceMeta = await sharp(sourcePath).metadata();
  const format = sourceMeta.format;

  const normalizedBuffer = await sharp(sourcePath)
    .rotate()
    .resize(STAMP_IMAGE_WIDTH, STAMP_IMAGE_HEIGHT, {
      fit: 'cover',
      position: 'centre',
      withoutEnlargement: false,
    })
    .toBuffer();

  const badge = buildCodeBadgeSvg(`COD ${trimmedCode}`);
  let pipeline = sharp(normalizedBuffer).composite([
    {
      input: badge.svg,
      left: badge.left,
      top: badge.top,
    },
  ]);

  const sourceExt = path.extname(sourcePath).toLowerCase();
  let outputExt: 'png' | 'webp' | 'jpg';
  if (format === 'png' || sourceExt === '.png') {
    outputExt = 'png';
    pipeline = pipeline.png();
  } else if (format === 'webp' || sourceExt === '.webp') {
    outputExt = 'webp';
    pipeline = pipeline.webp({ quality: 90 });
  } else {
    outputExt = 'jpg';
    pipeline = pipeline.jpeg({ quality: 90 });
  }

  await fs.mkdir(STAMPED_DIR, { recursive: true });
  const safeCode = sanitizeCodeForFilename(trimmedCode);
  const filename = `cod-${safeCode}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${outputExt}`;
  const targetPath = path.join(STAMPED_DIR, filename);

  await pipeline.toFile(targetPath);

  return `${STAMPED_PREFIX}${filename}`;
}

/**
 * Remove com segurança um arquivo carimbado antigo em uploads/stamped/.
 */
export async function deleteManagedStampedFile(
  imageUrl: string | null | undefined
): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith(STAMPED_PREFIX)) {
    return;
  }
  const rel = imageUrl.slice(STAMPED_PREFIX.length);
  if (!rel || rel.includes('..')) {
    return;
  }
  const targetPath = path.resolve(STAMPED_DIR, rel);
  if (!isInsideDir(targetPath, STAMPED_DIR)) {
    return;
  }
  await fs.unlink(targetPath).catch((err: NodeJS.ErrnoException) => {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  });
}

interface ExistingDecorationImageRow {
  id: number;
  code: string;
  image_url: string;
  original_image_url: string | null;
}

/**
 * Garante que todas as decorações existentes com código tenham sua versão
 * carimbada em uploads/stamped/ (idempotente para uso em db:setup).
 */
export async function ensureStampedImagesForExistingDecorations(
  pool: Pool
): Promise<number> {
  const result = await pool.query<ExistingDecorationImageRow>(
    `SELECT id, code, image_url, original_image_url
     FROM decorations
     WHERE code IS NOT NULL
     ORDER BY id ASC`
  );

  let stampedCount = 0;

  for (const row of result.rows) {
    const alreadyStampedUrl = row.image_url.startsWith(STAMPED_PREFIX);
    const stampedPath = alreadyStampedUrl ? resolveLocalImagePath(row.image_url) : null;

    if (alreadyStampedUrl && stampedPath && fsSync.existsSync(stampedPath)) {
      try {
        const meta = await sharp(stampedPath).metadata();
        if (meta.width === STAMP_IMAGE_WIDTH && meta.height === STAMP_IMAGE_HEIGHT) {
          continue;
        }
      } catch {
        // Arquivo ilegível/corrompido: recarimba abaixo a partir da original
      }
    }

    const previousUrl = row.image_url;
    const sourceUrl = row.original_image_url || row.image_url;
    const stampedUrl = await stampDecorationImage(sourceUrl, row.code);

    if (stampedUrl.startsWith(STAMPED_PREFIX)) {
      await pool.query(
        `UPDATE decorations
         SET image_url = $1,
             original_image_url = COALESCE(original_image_url, $2)
         WHERE id = $3`,
        [stampedUrl, sourceUrl, row.id]
      );
      if (previousUrl !== stampedUrl) {
        await deleteManagedStampedFile(previousUrl).catch(() => undefined);
      }
      stampedCount += 1;
    }
  }

  return stampedCount;
}
