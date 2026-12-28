import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { loadSite } from '../src/site.js';
import { buildReport } from '../src/report.js';
import { renderSlidesHtml } from '../src/slides.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-shift-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('shift heading levels', () => {
  it('shifts headings with a negative offset and promotes a leading level-N heading to title', () => {
    const input = join(root, 'doc.md');
    const source = '---\ntitle: Frontmatter Title\n---\n\n# Document Heading\n\n## Section\n\n### Detail\n';
    const doc = parseDocFile(input, source, 'doc', 'doc.html', false, { shiftHeadingLevelBy: -1 });
    expect(doc.title).toBe('Document Heading');
    expect(doc.headingTitle).toBe('Document Heading');
    expect(doc.headings.map((heading) => [heading.depth, heading.text])).toEqual([[1, 'Section'], [2, 'Detail']]);
    const html = renderMarkdownHtml(doc);
    expect(html).not.toContain('Document Heading');
    expect(html).toContain('<h1 id="section">');
    expect(html).toContain('<h2 id="detail">');
  });

  it('handles deeper negative shifts and turns headings below level 1 into paragraphs', () => {
    const source = '# L1\n\n## L2\n\n### L3\n\n#### L4\n';
    const doc = parseDocFile(join(root, 'deep.md'), source, 'deep', 'deep.html', false, { shiftHeadingLevelBy: -2 });
    expect(doc.headingTitle).toBeUndefined();
    expect(doc.headings.map((heading) => [heading.depth, heading.text])).toEqual([[1, 'L3'], [2, 'L4']]);
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<p>L1</p>');
    expect(html).toContain('<p>L2</p>');
    expect(html).toContain('<h1 id="l3">');
    expect(html).toContain('<h2 id="l4">');
  });

  it('promotes a leading level-N heading only when N matches a negative shift', () => {
    const source = '## Leading Two\n\n### Section\n';
    const shifted = parseDocFile(join(root, 'two.md'), source, 'two', 'two.html', false, { shiftHeadingLevelBy: -2 });
    expect(shifted.title).toBe('Leading Two');
    expect(shifted.headings.map((heading) => [heading.depth, heading.text])).toEqual([[1, 'Section']]);

    const notLeading = parseDocFile(join(root, 'later.md'), 'Intro paragraph.\n\n# Later Title\n', 'later', 'later.html', false, { shiftHeadingLevelBy: -1 });
    expect(notLeading.headingTitle).toBeUndefined();
    expect(notLeading.headings).toEqual([]);
    expect(renderMarkdownHtml(notLeading)).toContain('<p>Later Title</p>');
  });

  it('supports positive shifts and caps levels at 6', () => {
    const source = '# One\n\n## Two\n\n###### Six\n';
    const doc = parseDocFile(join(root, 'positive.md'), source, 'positive', 'positive.html', false, { shiftHeadingLevelBy: 1 });
    expect(doc.headings.map((heading) => [heading.depth, heading.text])).toEqual([[2, 'One'], [3, 'Two'], [6, 'Six']]);
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<h2 id="one">');
    expect(html).toContain('<h3 id="two">');
    expect(html).toContain('<h6 id="six">');
  });

  it('applies heading shifts to reports, slides, and check', async () => {
    const reportInput = join(root, 'report.md');
    writeFileSync(reportInput, '---\ntitle: Old Title\n---\n\n# Real Title\n\n## Summary\n\nBody.\n');
    const report = await buildReport({ input: reportInput, out: join(root, 'report-out', 'report.html'), shiftHeadingLevelBy: -1 });
    const reportHtml = readFileSync(report.output, 'utf8');
    expect(reportHtml).toContain('<title>Real Title</title>');
    expect(reportHtml).toContain('<h1>Real Title</h1>');
    expect(reportHtml).toContain('<h1 id="summary">');
    expect(reportHtml).not.toContain('Old Title');

    const deck = renderSlidesHtml(join(root, 'deck.md'), '# Deck Title\n\n---\n\n## Slide One\n\nText.\n', { shiftHeadingLevelBy: -1 });
    expect(deck.title).toBe('Deck Title');
    expect(deck.html).toContain('slide-cover');
    expect(deck.html).toContain('<h1 id="slide-1-slide-one">');

    const checkFile = join(root, 'check.md');
    writeFileSync(checkFile, '# Check Title\n\n## Section\n\n[good](#section)\n');
    expect(checkInput(checkFile, { shiftHeadingLevelBy: -1 }).diagnostics).toEqual([]);
  });

  it('reads shiftHeadingLevelBy from docs.config.json in site builds', () => {
    const dir = join(root, 'site');
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'docs.config.json'), JSON.stringify({ shiftHeadingLevelBy: -1 }));
    writeFileSync(join(dir, 'docs', 'page.md'), '# Site Page Title\n\n## Intro\n\nText.\n');
    const site = loadSite(dir);
    expect(site.shiftHeadingLevelBy).toBe(-1);
    expect(site.docs[0].title).toBe('Site Page Title');
    expect(site.docs[0].headings.map((heading) => [heading.depth, heading.text])).toEqual([[1, 'Intro']]);
  });
});
