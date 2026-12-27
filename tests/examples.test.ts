import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { buildReport } from '../src/report.js';

const out = mkdtempSync(join(tmpdir(), 'flowdoc-examples-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('runnable agent loop examples', () => {
  for (const name of ['simple-web-app-loop', 'flowdoc-self-loop']) {
    it(`validates and renders ${name}`, async () => {
      const report = join('examples', name, 'report.md');
      expect(existsSync(report)).toBe(true);
      expect(checkInput(report).diagnostics).toEqual([]);
      const result = await buildReport({ input: report, out: join(out, name, 'report.html'), manifest: true });
      const html = readFileSync(result.output, 'utf8');
      expect(html).toContain('<!doctype html>');
      expect(html).toContain('data-review-form');
      expect(result.manifestPath && existsSync(result.manifestPath)).toBe(true);
    });
  }
});
