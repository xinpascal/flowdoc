import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkReport, renderReport, renderSlides, sanitizeRawHtml } from '../src/index.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-api-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('public library API', () => {
  it('exposes aliases for validating and rendering reports and slides', async () => {
    const report = join(root, 'report.md');
    writeFileSync(report, '---\ntitle: API Report\n---\n\n## Summary\n\nHello <script>alert(1)</script>\n');
    expect(checkReport(report).ok).toBe(true);
    const rendered = await renderReport(report, { out: join(root, 'report.html'), manifest: true });
    expect(rendered.outputs[0].format).toBe('html');
    expect(readFileSync(rendered.output, 'utf8')).toContain('Hello');
    expect(readFileSync(rendered.output, 'utf8')).not.toContain('<script>alert(1)</script>');
    expect(rendered.manifest?.tool).toBe('flowdoc');

    const deck = join(root, 'deck.md');
    writeFileSync(deck, '---\ntitle: API Deck\n---\n\n# One\n\nHello\n');
    const slides = await renderSlides(deck, { out: join(root, 'deck.html') });
    expect(slides.slides).toBe(2);
    expect(readFileSync(slides.output, 'utf8')).toContain('API Deck');
    expect(sanitizeRawHtml('<script>x</script>ok')).toBe('ok');
  });

  it('accepts inline markdown objects in library helpers', async () => {
    expect(checkReport({ markdown: '---\ntitle: Inline\n---\n\nBody.\n' }).ok).toBe(true);
    const reportOut = join(root, 'inline-api', 'report.html');
    const rendered = await renderReport({ markdown: '---\ntitle: API Inline\n---\n\nHello from object.\n' }, { out: reportOut });
    expect(readFileSync(rendered.output, 'utf8')).toContain('Hello from object.');
    const deckOut = join(root, 'inline-api', 'deck.html');
    const slides = await renderSlides({ markdown: '---\ntitle: Inline Deck\n---\n\n# One\n\nHi\n' }, { out: deckOut });
    expect(slides.slides).toBe(2);
    expect(readFileSync(deckOut, 'utf8')).toContain('Inline Deck');
  });
});
