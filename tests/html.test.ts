import { describe, expect, it } from 'vitest';
import { renderMarkdownHtml, renderPageHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { loadSite } from '../src/site.js';
import { printDocumentHtml } from '../src/pdf.js';

const site = loadSite('fixtures/content');

describe('HTML rendering', () => {
  it('renders pages with sidebar navigation, active page TOC, and links', () => {
    const api = site.docs.find((doc) => doc.slug === 'api')!;
    const html = renderPageHtml(site, api);
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('data-theme');
    expect(html).toContain('>API<');
    expect(html).toContain('href="#options"');
    expect(html).toContain('class="nav-link is-current"');
    expect(html).toContain('assets/site.css');
    expect(html).toContain('assets/site.js');
  });

  it('renders highlighted code, tables, and Pele diagrams', () => {
    const api = site.docs.find((doc) => doc.slug === 'api')!;
    const html = renderMarkdownHtml(api);
    expect(html).toContain('class="doc-code"');
    expect(html).toMatch(/class="syn-/);
    expect(html).toContain('<table>');
    expect(html).toContain('class="diagram"');
    expect(html).toContain('class="pele pele-flowchart"');
    expect(html).toContain('data-pele-theme="auto"');
  });

  it('rewrites markdown links to generated pages', () => {
    const home = site.home!;
    const html = renderMarkdownHtml(home);
    expect(html).toContain('href="./api.html"');
    expect(html).toContain('href="./guide/getting-started.html"');
  });

  it('reports Mermaid errors without failing the page', () => {
    const doc = parseDocFile('docs/bad.md', '```mermaid\nflowchart TD\n  A -->\n```\n', 'bad', 'bad.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('class="diagram-error"');
  });

  it('builds a print document with a TOC, page sections, and diagram SVGs', () => {
    const html = printDocumentHtml(site);
    expect(html).toContain('class="print-toc"');
    expect(html).toContain('href="#doc-api"');
    expect(html).toContain('href="#doc-api-options"');
    expect(html).toContain('href="#doc-api"');
    expect(html).toContain('class="print-doc" id="doc-api"');
    expect(html).toContain('class="pele pele-flowchart"');
    expect(html).toContain('href="#doc-guide-getting-started"');
    expect(html).toContain('src="data:image/svg+xml;base64,');
    expect(html).not.toContain('loading="lazy"');
  });
});
