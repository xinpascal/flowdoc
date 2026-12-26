import { describe, expect, it } from 'vitest';
import { parseCodeMeta } from '../src/codeMeta.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';

function render(markdown: string): { html: string; ids: string[] } {
  const doc = parseDocFile('ext.md', markdown, 'ext', 'ext.html');
  return { html: renderMarkdownHtml(doc), ids: doc.headings.map((heading) => heading.id) };
}

describe('Markdown extensions', () => {
  it('supports heading custom IDs and [TOC]', () => {
    const { html, ids } = render(`# Title {#custom-title}\n\n[TOC]\n\n## First\n\n### Nested\n\n## Second {#second-id}\n`);
    expect(ids).toEqual(['custom-title', 'first', 'nested', 'second-id']);
    expect(html).toContain('<h1 id="custom-title">');
    expect(html).toContain('class="markdown-toc"');
    expect(html).toContain('<a href="#first">First</a>');
    expect(html).toContain('<a href="#nested">Nested</a>');
    expect(html).toContain('<a href="#second-id">Second</a>');
    expect(html).not.toContain('[TOC]');
    expect(html).not.toContain('{#second-id}');
  });

  it('renders GitHub alerts and container admonitions', () => {
    const { html } = render(`> [!NOTE]\n> Alert body with **bold**.\n\n> [!WARNING] Custom warning\n> Warning body.\n\n:::tip Custom tip\nContainer body.\n:::\n`);
    expect(html).toContain('class="admonition admonition-note"');
    expect(html).toContain('<p class="admonition-title">Note</p>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('class="admonition admonition-warning"');
    expect(html).toContain('<p class="admonition-title">Custom warning</p>');
    expect(html).toContain('class="admonition admonition-tip"');
    expect(html).toContain('<p class="admonition-title">Custom tip</p>');
    expect(html).not.toContain('[!NOTE]');
    expect(html).not.toContain(':::tip');
  });

  it('renders tab groups as accessible panels', () => {
    const { html } = render(`:::tabs\n=== npm\n\`\`\`shell\nnpm install\n\`\`\`\n\n=== pnpm\n\`\`\`shell\npnpm add\n\`\`\`\n:::\n`);
    expect(html).toContain('class="tabs" data-tabs');
    expect(html).toContain('type="radio" class="tab-input"');
    expect(html).toContain('checked');
    expect(html).toContain('<label class="tab-label" for="tabs-ext-0-0">npm</label>');
    expect(html).toContain('<label class="tab-label" for="tabs-ext-0-1">pnpm</label>');
    expect(html).toContain('>npm</span> install');
    expect(html).toContain('>pnpm</span> add');
  });

  it('parses code titles and line highlight ranges', () => {
    expect(parseCodeMeta('title="demo.ts" {2,4-6}')).toEqual({
      title: 'demo.ts',
      highlightedLines: new Set([2, 4, 5, 6]),
    });
    const { html } = render('```ts title="demo.ts" {2}\nconst a = 1;\nconst b = 2;\n```\n');
    expect(html).toContain('<figcaption><span>demo.ts</span>');
    expect(html.match(/is-highlighted/g)?.length).toBe(1);
    expect(html).toContain('doc-code-line is-highlighted');
  });
});
