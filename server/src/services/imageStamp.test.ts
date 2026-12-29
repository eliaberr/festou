import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  ORIGINALS_DIR,
  STAMP_IMAGE_HEIGHT,
  STAMP_IMAGE_WIDTH,
  deleteManagedStampedFile,
  resolveLocalImagePath,
  stampDecorationImage,
} from './imageStamp.js';

describe('imageStamp service', () => {
  const tempFilesToDelete: string[] = [];
  const stampedUrlsToDelete: string[] = [];

  afterAll(async () => {
    for (const filePath of tempFilesToDelete) {
      await fs.unlink(filePath).catch(() => undefined);
    }
    for (const url of stampedUrlsToDelete) {
      await deleteManagedStampedFile(url);
    }
  });

  it('normalizes different aspect ratios to 1280x800 and stamps COD in the same bottom-left region', async () => {
    await fs.mkdir(ORIGINALS_DIR, { recursive: true });

    const cases = [
      { label: 'landscape16x9', width: 800, height: 450, code: '250102' },
      { label: 'portrait3x4', width: 600, height: 800, code: '250103' },
    ];

    for (const c of cases) {
      const filename = `unit-stamp-${c.label}-${Date.now()}.png`;
      const originalPath = path.join(ORIGINALS_DIR, filename);
      const originalUrl = `/api/uploads/originals/${filename}`;
      tempFilesToDelete.push(originalPath);

      await sharp({
        create: {
          width: c.width,
          height: c.height,
          channels: 4,
          background: { r: 240, g: 240, b: 240, alpha: 1 },
        },
      })
        .png()
        .toFile(originalPath);

      const stampedUrl = await stampDecorationImage(originalUrl, c.code);
      expect(stampedUrl.startsWith('/api/uploads/stamped/')).toBe(true);
      stampedUrlsToDelete.push(stampedUrl);

      const stampedPath = resolveLocalImagePath(stampedUrl);
      expect(stampedPath).not.toBeNull();

      const { data, info } = await sharp(stampedPath as string)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      expect(info.width).toBe(STAMP_IMAGE_WIDTH);
      expect(info.height).toBe(STAMP_IMAGE_HEIGHT);

      // Top-right region should remain untouched light gray (240, 240, 240)
      const trX = 1240;
      const trY = 20;
      const trIdx = (trY * info.width + trX) * info.channels;
      expect(data[trIdx]).toBe(240);
      expect(data[trIdx + 1]).toBe(240);
      expect(data[trIdx + 2]).toBe(240);

      // Bottom-left uniform badge region (left=32, top=696, h=76) must contain dark #1A1A2E pixels
      let darkPixelCount = 0;
      for (let y = 700; y < 770; y += 1) {
        for (let x = 36; x < 220; x += 1) {
          const idx = (y * info.width + x) * info.channels;
          if (data[idx] < 90 && data[idx + 1] < 90 && data[idx + 2] < 110) {
            darkPixelCount += 1;
          }
        }
      }
      expect(darkPixelCount).toBeGreaterThan(2000);
    }
  });

  it('blocks path traversal and external URLs in resolveLocalImagePath', () => {
    expect(resolveLocalImagePath('https://example.com/photo.jpg')).toBeNull();
    expect(resolveLocalImagePath('/api/uploads/../../etc/passwd')).toBeNull();
    expect(resolveLocalImagePath('/images/../../package.json')).toBeNull();
  });
});
