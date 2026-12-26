import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ParsedDoc } from './types.js';

const IMAGE_MIME: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
};

export function localAssetPath(url: string, doc: ParsedDoc): string | undefined {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) {
    if (url.startsWith('file:')) return fileURLToPath(url);
    return undefined;
  }
  const clean = url.split(/[?#]/)[0];
  let decoded: string;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }
  const path = isAbsolute(decoded) ? decoded : resolve(dirname(doc.sourcePath), decoded);
  return existsSync(path) ? path : undefined;
}

export function dataUrlFor(url: string, doc: ParsedDoc): string {
  const path = localAssetPath(url, doc);
  if (!path) return url;
  try {
    const mime = IMAGE_MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
    return `data:${mime};base64,${readFileSync(path).toString('base64')}`;
  } catch {
    return url;
  }
}
