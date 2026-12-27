import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildSlides, renderSlidesHtml } from '../src/slides.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-slides-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const deck = `---
title: Migration Plan Review
description: Moving the billing service
organization: Acme Research
agent:
  name: coding-agent
  runId: run-42
---

## Recommendation

Move to **Region B**.

---

## Metrics

| Metric | Before |
| --- | ---: |
| p95 | 420ms |

---

## Risky HTML

Safe <kbd>K</kbd> <script>alert(1)</script>
`;

describe('flowdoc slides', () => {
  it('splits slides on --- and renders a self-contained deck with cover and navigation', () => {
    const input = join(root, 'deck.md');
    writeFileSync(input, deck);
    const rendered = renderSlidesHtml(input, deck, { theme: 'flexoki' });
    expect(rendered.slides).toBe(4);
    expect(rendered.title).toBe('Migration Plan Review');
    expect(rendered.html).toContain('<!doctype html>');
    expect(rendered.html).toContain('<section class="slide slide-cover is-active"');
    expect(rendered.html).toContain('Acme Research');
    expect(rendered.html).toContain('Moving the billing service');
    expect((rendered.html.match(/<section class="slide"/g) ?? []).length).toBe(3);
    expect(rendered.html).toContain('Move to <strong>Region B</strong>.');
    expect(rendered.html).toContain('data-slide-counter');
    expect(rendered.html).toContain('data-theme-toggle');
    expect(rendered.html).toContain('data-theme-option="material-blue"');
    expect(rendered.html).toContain('html[data-theme-preset="classic-serif"]');
    expect(rendered.html).toContain('ArrowRight');
    expect(rendered.html).toContain('http-equiv="Content-Security-Policy"');
    expect(rendered.html).toContain("script-src 'unsafe-inline'");
    expect(rendered.html).not.toContain('<link rel="stylesheet"');
    expect(rendered.html).not.toContain('<script src=');
    expect(rendered.html).toContain('<kbd>K</kbd>');
    expect(rendered.html).not.toContain('<script>alert(1)</script>');
  });

  it('supports allowRawHtml and strict no-script mode', () => {
    const input = join(root, 'trusted.md');
    writeFileSync(input, '---\ntitle: Trusted\n---\n\nSlide <script>alert(1)</script>\n');
    const trusted = renderSlidesHtml(input, readFileSync(input, 'utf8'), { allowRawHtml: true });
    expect(trusted.html).toContain('<script>alert(1)</script>');
    const strict = renderSlidesHtml(input, readFileSync(input, 'utf8'), { noScript: true });
    expect(strict.html).toContain("script-src 'none'");
    expect(strict.html).not.toContain('<script');
    expect(strict.html).toContain('class="slides-page no-script"');
    expect(strict.html).not.toContain('<nav class="slides-nav"');
    expect(strict.html).not.toContain('data-theme-toggle');
  });

  it('builds output files and reports hashes', async () => {
    const input = join(root, 'build.md');
    writeFileSync(input, '---\ntitle: Build Deck\n---\n\n# One\n\ntext\n\n---\n\n# Two\n\nmore\n');
    const result = await buildSlides({ input, out: join(root, 'out', 'deck.html') });
    expect(result.output).toBe(join(root, 'out', 'deck.html'));
    expect(result.slides).toBe(3);
    expect(result.outputs[0]).toMatchObject({ format: 'html', bytes: readFileSync(result.output).length });
    expect(result.outputs[0].sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('blocks remote images and tightens CSP in offline mode', () => {
    const input = join(root, 'offline.md');
    const source = '---\ntitle: Offline Deck\n---\n\n# Slide\n\n![Remote](https://example.com/a.png)\n';
    const html = renderSlidesHtml(input, source, { offline: true }).html;
    expect(html).not.toContain('https://example.com/a.png');
    expect(html).toContain('Remote');
    expect(html).toContain("img-src data: blob: 'self' file:");
    expect(html).not.toContain('https: http:');
  });

  it('writes a deterministic manifest with deck metadata and output hashes', async () => {
    const input = join(root, 'manifest-deck.md');
    const source = '---\ntitle: Manifest Deck\ndescription: Demo deck\norganization: Acme\n---\n\n# One\n\nHello\n\n---\n\n# Two\n\nBye\n';
    writeFileSync(input, source);
    const result = await buildSlides({ input, out: join(root, 'manifest-out', 'deck.html'), manifest: true });
    expect(result.manifestPath).toBe(join(root, 'manifest-out', 'deck.manifest.json'));
    const manifest = JSON.parse(readFileSync(result.manifestPath!, 'utf8')) as {
      tool: string;
      input: { path: string; bytes: number; sha256: string };
      metadata: { title?: string; organization?: string };
      options: { theme: string; formats: string[]; allowRawHtml: boolean; noScript: boolean; offline: boolean; redact: string[] };
      slides: number;
      outputs: Array<{ format: string; path: string; bytes: number; sha256: string }>;
    };
    expect(manifest.tool).toBe('flowdoc');
    expect(manifest.input).toMatchObject({ path: 'manifest-deck.md', bytes: Buffer.byteLength(source) });
    expect(manifest.metadata).toMatchObject({ title: 'Manifest Deck', organization: 'Acme' });
    expect(manifest.options).toMatchObject({ theme: 'flexoki', formats: ['html'], allowRawHtml: false, noScript: false, offline: false, redact: [] });
    expect(manifest.slides).toBe(3);
    expect(manifest.outputs[0]).toMatchObject({ format: 'html', path: 'deck.html', bytes: readFileSync(result.output).length });
    expect(result.outputs[0].sha256).toBe(manifest.outputs[0].sha256);
  });

  it('uses the configured language for the slide deck', () => {
    const input = join(root, 'lang.md');
    const source = '---\ntitle: Deck\nlang: zh-CN\n---\n\n# Slide\n\n文字\n';
    expect(renderSlidesHtml(input, source).html).toContain('<html lang="zh-CN"');
    expect(renderSlidesHtml(input, source, { lang: 'ja' }).html).toContain('<html lang="ja"');
  });

  it('renders a sources slide and resolves source citations', () => {
    const input = join(root, 'sources.md');
    const source = '---\ntitle: Sourced Deck\nsources:\n  - id: bench\n    title: Benchmark\n    href: https://example.com/bench\n  - id: logs\n    title: Logs\n---\n\n# Results\n\nSee [@source:bench] and [@source:logs].\n';
    const rendered = renderSlidesHtml(input, source);
    expect(rendered.slides).toBe(3);
    expect(rendered.html).toContain('<a class="xref xref-source" href="#source-bench">[1]</a>');
    expect(rendered.html).toContain('<a class="xref xref-source" href="#source-logs">[2]</a>');
    expect(rendered.html).toContain('class="slide slide-sources"');
    expect(rendered.html).toContain('<li id="source-bench"><span class="report-source-number">[1]</span> <a href="https://example.com/bench">Benchmark</a>');
    expect(rendered.html).toContain('<li id="source-logs"><span class="report-source-number">[2]</span> Logs');
    expect(rendered.html).toContain('target.closest');
  });
});
