import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { renderMarkdownHtml, renderPageHtml } from '../src/html.js';
import { applyHeadingNumbers, headingLabel, parseDocFile } from '../src/markdown.js';
import { printDocumentHtml } from '../src/pdf.js';
import { loadSite } from '../src/site.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-numbering-'));
const input = join(root, 'content');
mkdirSync(join(input, 'docs'), { recursive: true });
writeFileSync(join(input, 'docs.config.json'), JSON.stringify({ title: 'Numbered', headingNumbers: true }));
writeFileSync(
  join(input, 'docs', 'guide.md'),
  `---
title: Guide
---

## Intro

### Detail

## Notes <!-- no-number -->

### Hidden

## Next

## Appendix {#no-number}

### Sub

## End
`
);
writeFileSync(
  join(input, 'docs', 'other.md'),
  `---
title: Other
---

## Start
`
);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('heading numbering', () => {
  it('numbers headings and skips marked headings and their subheadings', () => {
    const doc = parseDocFile('guide.md', `## Intro\n### Detail\n## Notes <!-- no-number -->\n### Hidden\n## Next\n## Appendix {#no-number}\n### Sub\n## End\n`, 'guide', 'guide.html');
    applyHeadingNumbers([doc]);
    expect(doc.titleNumber).toBe('1');
    expect(doc.headings.map((heading) => headingLabel(heading))).toEqual([
      '1.1 Intro',
      '1.1.1 Detail',
      'Notes',
      'Hidden',
      '1.2 Next',
      'Appendix',
      'Sub',
      '1.3 End',
    ]);
    expect(doc.headings[2].text).toBe('Notes');
    expect(doc.headings[5].text).toBe('Appendix');
  });

  it('reads the config option and numbers headings across HTML and print output', () => {
    const site = loadSite(input);
    expect(site.headingNumbers).toBe(true);
    const guide = site.docs.find((doc) => doc.slug === 'guide')!;
    const other = site.docs.find((doc) => doc.slug === 'other')!;
    expect(guide.titleNumber).toBe('1');
    expect(other.titleNumber).toBe('2');

    const body = renderMarkdownHtml(guide);
    expect(body).toContain('>1.1 Intro</span>');
    expect(body).toContain('>1.2 Next</span>');
    expect(body).not.toContain('no-number');

    const page = renderPageHtml(site, guide);
    expect(page).toContain('>Guide</span>');
    expect(page).toContain('>Intro</a>');
    expect(page).not.toContain('>1 Guide</span>');
    expect(page).not.toContain('>1.1 Intro</a>');

    const print = printDocumentHtml(site);
    expect(print).toContain('class="print-toc is-numbered"');
    expect(print).toContain('<h1>1 Guide</h1>');
    expect(print).toContain('>1.2 Next</a>');
    expect(print).toContain('<h1>2 Other</h1>');
    expect(print).toContain('>2.1 Start</span>');
  });

  it('supports unnumbered documents without advancing chapter numbers', () => {
    const cover = parseDocFile('cover.md', '---\ntitle: Cover\nunnumbered: true\n---\n\n## Intro\n', 'cover', 'cover.html');
    const chapter = parseDocFile('chapter.md', '---\ntitle: Chapter\n---\n\n## Start\n', 'chapter', 'chapter.html');
    applyHeadingNumbers([cover, chapter]);
    expect(cover.titleNumber).toBeUndefined();
    expect(cover.headingNumbers.size).toBe(0);
    expect(chapter.titleNumber).toBe('1');
    expect(headingLabel(chapter.headings[0])).toBe('1.1 Start');
  });

  it('can be enabled through loadSite without changing the default', () => {
    expect(loadSite(input).docs[0].titleNumber).toBe('1');
    const plain = loadSite('fixtures/content');
    expect(plain.headingNumbers).toBe(false);
    expect(plain.docs.every((doc) => doc.titleNumber === undefined)).toBe(true);
    const numbered = loadSite('fixtures/content', undefined, undefined, true);
    const guide = numbered.docs.find((doc) => doc.slug === 'guide/getting-started')!;
    expect(guide.titleNumber).toBe('4');
    expect(renderMarkdownHtml(guide)).toContain('4.1 Requirements');
  });
});
