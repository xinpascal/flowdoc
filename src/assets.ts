import { existsSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { ParsedDoc } from './types.js';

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

export function fileUrlFor(url: string, doc: ParsedDoc): string {
  const path = localAssetPath(url, doc);
  return path ? pathToFileURL(path).href : url;
}
