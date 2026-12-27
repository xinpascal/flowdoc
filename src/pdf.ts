import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright-core';
import { dataUrlFor } from './assets.js';
import { badgeHtml, escapeHtml, renderMarkdownHtml } from './html.js';
import { headingLabel } from './markdown.js';
import { themeCss } from './themes.js';
import { NESTED_FRAMES_SCRIPT } from './nested.js';
import type { ParsedDoc, SiteModel } from './types.js';

const asset = (name: string): string => readFileSync(fileURLToPath(new URL(`../assets/${name}`, import.meta.url)), 'utf8');

export function printDocumentHtml(site: SiteModel): string {
  const css = `${asset('temml.css')}\n${asset('site.css')}\n${themeCss(site.theme)}\n${asset('print.css')}`;
  const anchor = (slug: string): string => `doc-${slug.replace(/[^\w-]+/g, '-')}`;
  const printLink = (url: string, doc: ParsedDoc): string => {
    if (url.startsWith('#')) return `#${anchor(doc.slug)}-${url.slice(1)}`;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url) || /^\//.test(url)) return url;
    const [pathPart, hash] = url.split('#', 2);
    if (!/\.md$/i.test(pathPart)) return url;
    const dir = dirname(doc.slug);
    let slug = posix.normalize(posix.join(dir === '.' ? '' : dir, pathPart)).replace(/\.md$/i, '');
    if (slug.endsWith('/index')) slug = slug.slice(0, -'/index'.length);
    if (!site.docs.some((item) => item.slug === slug)) return url;
    return `#${anchor(slug)}${hash ? `-${hash}` : ''}`;
  };
  const sectionAnchor = (key: string): string => `section-${key.replace(/[^\w-]+/g, '-')}`;
  const docTocEntry = (doc: ParsedDoc): string => {
    const sections = doc.headings
      .filter((heading) => heading.depth === 2)
      .map((heading) => `<li><a href="#${escapeHtml(anchor(doc.slug))}-${escapeHtml(heading.id)}">${escapeHtml(headingLabel(heading))}${heading.badges.map(badgeHtml).join('')}</a></li>`)
      .join('');
    const title = doc.titleNumber ? `${doc.titleNumber} ${doc.title}` : doc.title;
    return `<li><a href="#${escapeHtml(anchor(doc.slug))}">${escapeHtml(title)}</a>${sections ? `<ul class="toc-sections">${sections}</ul>` : ''}</li>`;
  };
  const groups: Array<{ key: string; title?: string; number?: string; docs: ParsedDoc[] }> = [];
  for (const doc of site.docs) {
    const key = doc.sectionKey ?? '';
    const existing = groups.find((group) => group.key === key);
    if (existing) existing.docs.push(doc);
    else groups.push({ key, title: doc.sectionTitle, number: doc.sectionNumber, docs: [doc] });
  }
  const hasSectionGroups = groups.some((group) => Boolean(group.title));
  const toc = hasSectionGroups
    ? groups
        .map((group) => {
          const docsHtml = group.docs.map(docTocEntry).join('\n');
          if (!group.title) return docsHtml;
          const label = group.number ? `${group.number} ${group.title}` : group.title;
          return `<li class="toc-section"><a href="#${escapeHtml(sectionAnchor(group.key))}">${escapeHtml(label)}</a>${docsHtml ? `<ol class="toc-section-docs">${docsHtml}</ol>` : ''}</li>`;
        })
        .join('\n')
    : site.docs.map(docTocEntry).join('\n');
  const renderPrintDoc = (doc: ParsedDoc): string => {
    const body = renderMarkdownHtml(doc, { imageSrc: dataUrlFor, linkHref: printLink, headingIdPrefix: `${anchor(doc.slug)}-`, lazyImages: false, diagramMaxWidth: 640, allowRawHtml: site.allowRawHtml, blockRemoteImages: site.offline });
    const description = doc.description ? `<p class="doc-description">${escapeHtml(doc.description)}</p>` : '';
    const title = doc.titleNumber ? `${doc.titleNumber} ${doc.title}` : doc.title;
    return `<section class="print-doc" id="${escapeHtml(anchor(doc.slug))}">
  <header class="doc-title">
    <h1>${escapeHtml(title)}</h1>
    ${description}
  </header>
  <div class="markdown-doc">
${body}
  </div>
</section>`;
  };
  const docs = hasSectionGroups
    ? groups
        .map((group) => {
          const docsHtml = group.docs.map(renderPrintDoc).join('\n');
          if (!group.title) return docsHtml;
          const label = group.number ? `${group.number} ${group.title}` : group.title;
          return `<section class="print-section-title" id="${escapeHtml(sectionAnchor(group.key))}"><h1>${escapeHtml(label)}</h1></section>\n${docsHtml}`;
        })
        .join('\n')
    : site.docs.map(renderPrintDoc).join('\n');
  const subtitle = site.home?.description || site.docs[0]?.description || '';
  return `<!doctype html>
<html lang="${escapeHtml(site.lang)}" data-theme="light" data-theme-preset="${escapeHtml(site.defaultTheme)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(site.title)}</title>
<style>${css}</style>
</head>
<body>
<section class="print-cover">
  <h1>${escapeHtml(site.title)}</h1>
  ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
</section>
<nav class="print-toc${site.headingNumbers ? ' is-numbered' : ''}" aria-label="Contents">
  <h1>Contents</h1>
  <ol>${toc}</ol>
</nav>
${docs}
</body>
</html>`;
}

export async function buildPdf(site: SiteModel, browser: Browser, outPath: string): Promise<void> {
  const html = printDocumentHtml(site);
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(NESTED_FRAMES_SCRIPT);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((image) => (image.complete ? undefined : new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      }))));
    });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      // Chromium writes the document outline only when tagged PDF is on as well.
      tagged: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font-size:8px;color:${site.theme.light.muted};padding:0 18mm;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
      margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' },
      outline: true,
    });
    writeFileSync(outPath, pdf);
  } finally {
    await page.close();
  }
}
