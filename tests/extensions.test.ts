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
    expect(html).toContain('class="tab-list" role="tablist"');
    expect(html).toMatch(/<label class="tab-label[^"]*" for="tabs-ext-0-0">npm<\/label>/);
    expect(html).toMatch(/<label class="tab-label[^"]*" for="tabs-ext-0-1">pnpm<\/label>/);
    expect(html).toContain('>npm</span> install');
    expect(html).toContain('>pnpm</span> add');
  });

  it('renders inline badges and badges in tables of contents', () => {
    const doc = parseDocFile('badge.md', '# Title\n\n[TOC]\n\n## Admonitions :badge[ext]\n\nUse :badge[beta] here.\n', 'badge', 'badge.html');
    const html = renderMarkdownHtml(doc);
    expect(doc.headings[1].text).toBe('Admonitions');
    expect(doc.headings[1].id).toBe('admonitions');
    expect(doc.headings[1].badges).toEqual(['ext']);
    expect(html).toContain('<span class="heading-text">Admonitions <span class="badge">ext</span></span>');
    expect(html).toContain('<a href="#admonitions">Admonitions<span class="badge">ext</span></a>');
    expect(html).toContain('Use <span class="badge">beta</span> here.');
  });

  it('renders highlighting changes and leaves code untouched', () => {
    const { html } = render('{--deleted--} {++added++} {~~one~>a single~~} {==Highlighting==} `{--literal--}`\n\n```text\n{++code++}\n```\n');
    expect(html).toContain('<del class="critic critic-delete">deleted</del>');
    expect(html).toContain('<ins class="critic critic-insert">added</ins>');
    expect(html).toContain('<del class="critic critic-delete">one</del><ins class="critic critic-insert">a single</ins>');
    expect(html).toContain('<mark class="critic critic-highlight">Highlighting</mark>');
    expect(html).toContain('<code>{--literal--}</code>');
    expect(html).toContain('{++code++}');
  });

  it('renders subscript and superscript without breaking strikethrough', () => {
    const { html } = render('H~2~O and A^T^A, `H~2~O`, and ~~strike~~.\n');
    expect(html).toContain('H<sub>2</sub>O and A<sup>T</sup>A');
    expect(html).toContain('<code>H~2~O</code>');
    expect(html).toContain('<del>strike</del>');
  });

  it('does not rewrite syntax inside LaTeX math', () => {
    const { html } = render('Math $x^2$ and $y^2$ and $a_i^2$.\n\n$$\nx^2 + y^2\n$$\n');
    expect(html).toContain('math math-inline');
    expect(html).toContain('math-block');
    expect(html).not.toContain('temml-error');
  });

  it('renders file cards with type, filename, and size', () => {
    const { html } = render(':file[docs.pdf](../docs.pdf){size="1.9 MB"}\n\n:file[docs.docx](../docs.docx)\n');
    expect(html).toContain('class="file-grid"');
    expect(html).toContain('class="file-card file-card-pdf"');
    expect(html).toContain('<span class="file-card-icon" aria-hidden="true">PDF</span>');
    expect(html).toContain('<span class="file-card-name">docs.pdf</span>');
    expect(html).toContain('<span class="file-card-size">1.9 MB</span>');
    expect(html).toContain('href="../docs.pdf"');
    expect(html).not.toContain('download');
    expect(html).toContain('class="file-card file-card-docx"');
    expect(html).toContain('file-card-icon" aria-hidden="true">DOCX</span>');
  });

  it('renders footnotes with references and definitions', () => {
    const { html } = render('Text[^one] and more[^two].\n\n[^one]: First note.\n[^two]: Second note.\n');
    expect(html).toContain('class="footnote-ref"');
    expect(html).toContain('href="#fn-1"');
    expect(html).toContain('id="fn-1"');
    expect(html).toContain('First note.');
    expect(html).toContain('href="#fn-2"');
    expect(html).toContain('Second note.');
    expect(html).toContain('class="footnotes"');
    expect(html).not.toContain('[^one]');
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
