import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-gallery-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('gallery block', () => {
  it('renders list items as image-entry cards with rewritten links', () => {
    const source = `:::gallery
- [![Simple loop](./thumb.svg)](./simple.md)
  Feature report and review gate.
- [![External](https://example.com/x.svg)](https://example.com/page)
  External scenario description.
:::
`;
    const doc = parseDocFile(join(root, 'overview.md'), source, 'overview', 'overview.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<section class="gallery" aria-label="Gallery">');
    expect(html).toContain('<a class="gallery-card" href="./simple.html">');
    expect(html).toContain('<img src="./thumb.svg" alt="Simple loop"');
    expect(html).toContain('<div class="gallery-card-title">Simple loop</div>');
    expect(html).toContain('<p class="gallery-card-description">Feature report and review gate.</p>');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('External scenario description.');
  });

  it('renders gallery cards without unsafe links', () => {
    const source = ':::gallery\n- [![Unsafe](./thumb.svg)](javascript:alert(1))\n  Unsafe link item.\n:::\n';
    const doc = parseDocFile(join(root, 'unsafe.md'), source, 'unsafe', 'unsafe.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<div class="gallery-card"><div class="gallery-card-media">');
    expect(html).not.toContain('javascript:');
  });
});
