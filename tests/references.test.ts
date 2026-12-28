import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { buildReport } from '../src/report.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-refs-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('reference-style images and links', () => {
  it('resolves reference-style SVG Markdown images and links', async () => {
    writeFileSync(join(root, 'pic.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"></svg>');
    const input = join(root, 'report.md');
    writeFileSync(input, '---\ntitle: References\n---\n\n![SVG ref][pic]\n\nSee [the guide][guide].\n\n[pic]: ./pic.svg\n[guide]: https://example.com/guide\n');
    const doc = parseDocFile(input, readFileSync(input, 'utf8'), 'report', 'report.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<img src="./pic.svg" alt="SVG ref"');
    expect(html).toContain('<a href="https://example.com/guide" target="_blank" rel="noopener noreferrer">the guide</a>');
    expect(html).not.toContain('[pic]:');
    expect(checkInput(input).diagnostics).toEqual([]);
    const out = await buildReport({ input, out: join(root, 'out', 'report.html') });
    const rendered = readFileSync(out.output, 'utf8');
    expect(rendered).toContain('data:image/svg+xml;base64,');
    expect(rendered).not.toContain('alt="SVG ref" loading');
  });
});
