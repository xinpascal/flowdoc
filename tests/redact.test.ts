import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { applyRedaction, validateRedactPatterns } from '../src/redact.js';
import { buildReport } from '../src/report.js';
import { renderSlidesHtml } from '../src/slides.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-redact-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('source redaction', () => {
  it('replaces regex matches and validates patterns', () => {
    expect(applyRedaction('key sk-abc123 and sk-def456', ['sk-[a-z0-9]+'])).toBe('key [REDACTED] and [REDACTED]');
    expect(applyRedaction('token: xyz', ['token:\\s*\\S+'], '***')).toBe('***');
    expect(validateRedactPatterns(['ok', 'also-ok'])).toBeUndefined();
    expect(() => validateRedactPatterns(['['])).toThrow(/Invalid redact pattern/);
    expect(() => validateRedactPatterns([''])).toThrow(/must not be empty/);
  });

  it('redacts report sources before HTML rendering and records options in the manifest', async () => {
    const input = join(root, 'report.md');
    writeFileSync(input, '---\ntitle: Secret sk-abc123 report\n---\n\nToken: sk-abc123 and password=hello.\n');
    const result = await buildReport({
      input,
      out: join(root, 'out', 'report.html'),
      manifest: true,
      redact: ['sk-[a-z0-9]+', 'password=\\w+'],
      redactPlaceholder: '***',
    });
    const html = readFileSync(result.output, 'utf8');
    expect(html).not.toContain('sk-abc123');
    expect(html).not.toContain('password=hello');
    expect(html).toContain('Token: *** and ***.');
    expect(html).toContain('<title>Secret *** report</title>');
    const manifest = JSON.parse(readFileSync(result.manifestPath!, 'utf8'));
    expect(manifest.options).toMatchObject({ redact: ['sk-[a-z0-9]+', 'password=\\w+'], redactPlaceholder: '***' });
    const defaultPlaceholder = await buildReport({ input, out: join(root, 'out-default', 'report.html'), redact: ['sk-[a-z0-9]+'] });
    const defaultHtml = readFileSync(defaultPlaceholder.output, 'utf8');
    expect(defaultHtml).toContain('<title>Secret [REDACTED] report</title>');
    expect(defaultHtml).not.toContain('sk-abc123');
    await expect(buildReport({ input, out: join(root, 'bad', 'report.html'), redact: ['['] })).rejects.toThrow(/Invalid redact pattern/);
  });

  it('redacts slides sources before rendering', () => {
    const input = join(root, 'deck.md');
    const source = '---\ntitle: Deck\n---\n\n# Slide\n\nkey sk-abc123\n';
    const rendered = renderSlidesHtml(input, source, { redact: ['sk-[a-z0-9]+'] });
    expect(rendered.html).not.toContain('sk-abc123');
    expect(rendered.html).toContain('key [REDACTED]');
  });
});
