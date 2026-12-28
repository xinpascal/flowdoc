import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright-core';
import { dataUrlFor } from './assets.js';
import { launchBrowser } from './browser.js';
import { buildReportDocx } from './docx.js';
import { escapeHtml, renderMarkdownHtml, reportStatusLabel, themePresetDots, themeToggleButton } from './html.js';
import { parseDocFile, splitFrontmatter } from './markdown.js';
import { Rasterizer } from './raster.js';
import { applyRedaction, DEFAULT_REDACT_PLACEHOLDER, redactData, validateRedactPatterns } from './redact.js';
import { parseReportMetadata, reportFooterText, type ReportMetadata } from './reportMeta.js';
import { isRemoteUrl, isSafeLinkUrl } from './sanitize.js';
import { sourceAnchorId } from './xrefs.js';
import { resolveSiteThemes, themeCatalogCss, themeCss, type Theme, type ThemeEntry } from './themes.js';
import type { ParsedDoc } from './types.js';
import { VERSION } from './version.js';

const asset = (name: string): string => readFileSync(fileURLToPath(new URL(`../assets/${name}`, import.meta.url)), 'utf8');

export type ReportFormat = 'html' | 'pdf' | 'docx';

export interface ReportBuildOptions {
  input: string;
  out?: string;
  theme?: string;
  title?: string;
  formats?: ReportFormat[];
  allowRawHtml?: boolean;
  noScript?: boolean;
  manifest?: boolean;
  redact?: string[];
  redactPlaceholder?: string;
  offline?: boolean;
  assetRoot?: string;
  lang?: string;
  shiftHeadingLevelBy?: number;
}

export interface ReportOutput {
  format: ReportFormat;
  path: string;
  bytes: number;
  sha256: string;
}

export interface ReportManifest {
  tool: 'flowdoc';
  version: string;
  input: { path: string; bytes: number; sha256: string };
  metadata: ReportMetadata;
  options: {
    theme: string;
    title: string;
    formats: ReportFormat[];
    allowRawHtml: boolean;
    noScript: boolean;
    redact: string[];
    redactPlaceholder?: string;
    offline: boolean;
    lang: string;
    shiftHeadingLevelBy: number;
  };
  outputs: Array<{ format: ReportFormat; path: string; bytes: number; sha256: string }>;
}

export interface ReportBuildResult {
  output: string;
  bytes: number;
  html: string;
  outputs: ReportOutput[];
  manifestPath?: string;
  manifest?: ReportManifest;
}

const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

interface PreparedReport {
  inputPath: string;
  meta: ReportMetadata;
  doc: ParsedDoc;
  entry: ThemeEntry;
  title: string;
  lang: string;
  html: string;
}

function resolveOutputPaths(out: string | undefined, formats: ReportFormat[]): Record<ReportFormat, string> {
  const fallback = formats.length === 1 ? `report.${formats[0]}` : 'report';
  const rawOut = out ?? fallback;
  const target = resolve(rawOut);
  const dirLike = rawOut.endsWith('/') || rawOut.endsWith('\\') || (existsSync(target) && statSync(target).isDirectory()) || !extname(target);
  if (dirLike) {
    return Object.fromEntries(formats.map((format) => [format, join(target, `report.${format}`)])) as Record<ReportFormat, string>;
  }
  const extension = extname(target).toLowerCase();
  if (formats.length === 1 && extension === `.${formats[0]}`) {
    return { [formats[0]]: target } as Record<ReportFormat, string>;
  }
  const base = ['.html', '.htm', '.pdf', '.docx'].includes(extension) ? target.slice(0, -extension.length) : target;
  return Object.fromEntries(formats.map((format) => [format, `${base}.${format}`])) as Record<ReportFormat, string>;
}

function reportTocHtml(doc: ParsedDoc): string {
  const entries = doc.headings.filter((heading) => heading.depth === 2 || heading.depth === 3);
  if (entries.length < 2) return '';
  const link = (heading: ParsedDoc['headings'][number]): string => {
    const id = doc.headingIds.get(heading.node);
    if (!id) return '';
    return `<a href="#${escapeHtml(id)}">${escapeHtml(heading.text)}</a>`;
  };
  const items: string[] = [];
  let index = 0;
  while (index < entries.length) {
    const heading = entries[index];
    if (heading.depth === 3) {
      const content = link(heading);
      if (content) items.push(`<li class="report-toc-h3">${content}</li>`);
      index++;
      continue;
    }
    const sub: string[] = [];
    let next = index + 1;
    while (next < entries.length && entries[next].depth === 3) {
      const content = link(entries[next]);
      if (content) sub.push(`<li>${content}</li>`);
      next++;
    }
    const content = link(heading);
    if (content || sub.length > 0) {
      items.push(`<li class="report-toc-h2">${content}${sub.length > 0 ? `<ul class="report-toc-sub">${sub.join('')}</ul>` : ''}</li>`);
    }
    index = next;
  }
  if (items.length < 2) return '';
  return `<nav class="report-toc" aria-label="Contents"><h2>Contents</h2><ul>${items.join('')}</ul></nav>`;
}

function prepareReport(inputPath: string, raw: string, options: Omit<ReportBuildOptions, 'input'> = {}): PreparedReport {
  validateRedactPatterns(options.redact ?? []);
  const placeholder = options.redactPlaceholder || DEFAULT_REDACT_PLACEHOLDER;
  const { data: rawData, body: rawBody } = splitFrontmatter(raw);
  const data = redactData(rawData as Record<string, unknown>, options.redact, placeholder);
  const bodyContent = applyRedaction(rawBody, options.redact, placeholder);
  const meta = parseReportMetadata(data);
  const slug = basename(inputPath).replace(/\.md$/i, '');
  const doc = parseDocFile(inputPath, bodyContent, slug, `${slug}.html`, false, { shiftHeadingLevelBy: options.shiftHeadingLevelBy });
  doc.assetRoot = options.assetRoot ? resolve(options.assetRoot) : dirname(resolve(inputPath));
  const catalog = resolveSiteThemes(undefined, options.theme, dirname(inputPath), process.cwd());
  const entry = catalog.entries.find((item) => item.id === catalog.defaultId)!;
  const title = options.title?.trim() || doc.headingTitle || meta.title || doc.title;
  const body = renderMarkdownHtml(doc, { imageSrc: dataUrlFor, lazyImages: false, headingNumbers: false, allowRawHtml: options.allowRawHtml, blockRemoteImages: options.offline, sources: meta.sources });
  const toc = reportTocHtml(doc);

  const metaRows: [string, string][] = [];
  if (meta.agent) {
    const agentParts = [meta.agent.name, meta.agent.model, meta.agent.runId ? `run ${meta.agent.runId}` : undefined].filter(Boolean);
    if (agentParts.length > 0) metaRows.push(['Agent', agentParts.join(' · ')]);
  }
  if (meta.generatedAt) metaRows.push(['Generated', meta.generatedAt]);
  if (meta.audience) metaRows.push(['Audience', meta.audience]);
  if (meta.version) metaRows.push(['Version', meta.version]);
  if (meta.confidence) metaRows.push(['Confidence', meta.confidence]);
  const metaHtml = metaRows.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  const footerText = reportFooterText(meta);
  const logoSrc = meta.logo && !(options.offline && isRemoteUrl(meta.logo)) ? dataUrlFor(meta.logo, doc) : undefined;
  const logoHtml = logoSrc ? `<img class="report-logo" src="${escapeHtml(logoSrc)}" alt="${escapeHtml(meta.organization || 'Logo')}" />` : '';
  const organizationHtml = meta.organization ? `<span class="report-eyebrow report-organization">${escapeHtml(meta.organization)}</span>` : '';
  const status = meta.status;
  const statusPill = status ? `<span class="report-status-pill" data-state="${escapeHtml(status)}">${escapeHtml(reportStatusLabel(status))}</span>` : '';
  const numberedSources = meta.sources?.some((source) => source.id) ?? false;
  const sources = meta.sources?.length
    ? `<section class="report-sources"><h2>Sources</h2><ul>${meta.sources
        .map((source, index) => {
          const label = escapeHtml(source.title || source.id || source.href || 'Source');
          const idAttr = source.id ? ` id="${escapeHtml(sourceAnchorId(source.id))}"` : '';
          const prefix = numberedSources ? `<span class="report-source-number">[${index + 1}]</span> ` : '';
          const content = source.href && isSafeLinkUrl(source.href) ? `<a href="${escapeHtml(source.href)}">${label}</a>` : label;
          return `<li${idAttr}>${prefix}${content}</li>`;
        })
        .join('')}</ul></section>`
    : '';
  const review = meta.review && !options.noScript
    ? `
  <section class="report-review" data-review-form data-report="${escapeHtml(basename(inputPath))}" data-title="${escapeHtml(title)}" data-version="${escapeHtml(meta.version ?? '')}">
    <h2>Review</h2>
    <p class="report-review-hint">Approve the report or request changes. Under <code>flowdoc serve</code> the review is saved next to the report; standalone files download a JSON review file.</p>
    <div class="report-review-latest" data-review-latest hidden></div>
    <div class="report-review-fields">
      <label>Reviewer<input type="text" name="reviewer" autocomplete="name" placeholder="Your name" /></label>
      <label>Comment<textarea name="comment" rows="3" placeholder="Decision, questions, or requested changes"></textarea></label>
    </div>
    <div class="report-review-actions">
      <button type="button" class="report-review-button" data-review-decision="approved">Approve</button>
      <button type="button" class="report-review-button report-review-button-secondary" data-review-decision="changes-requested">Request changes</button>
      <span class="report-review-status" data-review-status role="status"></span>
    </div>
  </section>` : '';
  const lang = options.lang?.trim() || meta.lang || 'en';
  const presetIds = catalog.entries.map((item) => item.id).join(',');
  const css = `${asset('temml.css')}\n${asset('site.css')}\n${themeCatalogCss(catalog.entries)}`;
  const js = asset('site.js').replace(/<\/script/gi, '<\\/script');
  const imgSrc = options.offline ? "img-src data: blob: 'self' file:" : "img-src data: blob: https: http: 'self' file:";
  const csp = options.noScript
    ? `default-src 'none'; style-src 'unsafe-inline'; ${imgSrc}; font-src data:; script-src 'none'; base-uri 'none'; form-action 'none'`
    : `default-src 'none'; style-src 'unsafe-inline'; ${imgSrc}; font-src data:; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'`;
  const headScript = options.noScript
    ? ''
    : `<script>
(() => {
  let pref = 'system';
  try {
    const saved = localStorage.getItem('flowdoc:theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') pref = saved;
  } catch {}
  const light = pref === 'system' ? matchMedia('(prefers-color-scheme: light)').matches : pref === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.documentElement.dataset.themePreference = pref;
})();
</script>
`;
  const bodyScript = options.noScript ? '' : `<script>${js}</script>\n`;
  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}" data-theme="light" data-theme-default="${escapeHtml(entry.id)}" data-theme-presets="${escapeHtml(presetIds)}" data-theme-preset="${escapeHtml(entry.id)}">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="${csp}" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark light" />
<title>${escapeHtml(title)}</title>
<style>${css}</style>
${headScript}</head>
<body class="report-page${options.noScript ? ' no-script' : ''}">
${options.noScript ? '' : `<div class="report-tools">${themePresetDots(catalog.entries, entry.id)}${themeToggleButton()}</div>`}
<main class="report-shell">
  <header class="report-cover">
    ${logoHtml}
    <div class="report-eyebrow-row">${statusPill}${organizationHtml}${meta.audience ? `<span class="report-eyebrow">${escapeHtml(meta.audience)}</span>` : ''}</div>
    <h1>${escapeHtml(title)}</h1>
    ${meta.description ? `<p class="report-description">${escapeHtml(meta.description)}</p>` : ''}
    ${metaHtml ? `<dl class="report-meta">${metaHtml}</dl>` : ''}
  </header>
  ${toc}
  <article class="markdown-doc report-body">
${body}
  </article>
  ${review}
  ${sources}
  <footer class="report-footer">${escapeHtml(footerText)}</footer>
</main>
${bodyScript}</body>
</html>
`;
  return { inputPath, meta, doc, entry, title, lang, html };
}

export function printReportHtml(inputPath: string, raw: string, options: Omit<ReportBuildOptions, 'input'> = {}): { html: string; title: string } {
  const prepared = prepareReport(inputPath, raw, options);
  return { html: prepared.html, title: prepared.title };
}

async function writeReportPdf(html: string, outPath: string, browser: Browser, theme: Theme, footerText?: string): Promise<void> {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((image) => (image.complete ? undefined : new Promise<void>((resolveLoad) => {
        image.addEventListener('load', () => resolveLoad(), { once: true });
        image.addEventListener('error', () => resolveLoad(), { once: true });
      }))));
    });
    const pageNumbers = '<span class="pageNumber"></span> / <span class="totalPages"></span>';
    const footerTemplate = footerText
      ? `<div style="width:100%;font-family:Arial,sans-serif;font-size:8px;color:${theme.light.muted};padding:0 18mm;display:flex;justify-content:space-between;align-items:center"><span>${escapeHtml(footerText)}</span><span>${pageNumbers}</span></div>`
      : `<div style="width:100%;font-size:8px;color:${theme.light.muted};padding:0 18mm;text-align:center">${pageNumbers}</div>`;
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      tagged: true,
      outline: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate,
      margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' },
    });
    writeFileSync(outPath, pdf);
  } finally {
    await page.close();
  }
}

async function writeReportDocx(prepared: PreparedReport, outPath: string, browser: Browser, titleOverride?: string): Promise<void> {
  const rasterizer = new Rasterizer(browser, themeCss(prepared.entry.theme));
  try {
    await buildReportDocx(prepared.doc, prepared.entry.theme, prepared.meta, rasterizer, outPath, titleOverride);
  } finally {
    await rasterizer.close();
  }
}

export async function buildReport(options: ReportBuildOptions): Promise<ReportBuildResult> {
  const inputPath = resolve(options.input);
  if (!existsSync(inputPath) || !statSync(inputPath).isFile()) {
    throw new Error(`flowdoc report expects a Markdown file: ${options.input}`);
  }
  if (!/\.md$/i.test(inputPath)) {
    throw new Error(`flowdoc report expects a Markdown file: ${options.input}`);
  }
  const formats: ReportFormat[] = [...new Set(options.formats?.length ? options.formats : ['html' as ReportFormat])];
  const raw = readFileSync(inputPath, 'utf8');
  const prepared = prepareReport(inputPath, raw, options);
  const paths = resolveOutputPaths(options.out, formats);
  const outputs: ReportOutput[] = [];

  let browser: Browser | undefined;
  try {
    if (formats.includes('pdf') || formats.includes('docx')) browser = await launchBrowser();
    for (const format of formats) {
      const path = paths[format];
      mkdirSync(dirname(path), { recursive: true });
      if (format === 'html') {
        writeFileSync(path, prepared.html);
        const data = Buffer.from(prepared.html);
        outputs.push({ format, path, bytes: data.length, sha256: sha256(data) });
      } else if (format === 'pdf') {
        await writeReportPdf(prepared.html, path, browser!, prepared.entry.theme, reportFooterText(prepared.meta));
        const data = readFileSync(path);
        outputs.push({ format, path, bytes: data.length, sha256: sha256(data) });
      } else {
        await writeReportDocx(prepared, path, browser!, options.title);
        const data = readFileSync(path);
        outputs.push({ format, path, bytes: data.length, sha256: sha256(data) });
      }
    }
  } finally {
    await browser?.close();
  }

  let manifestPath: string | undefined;
  let manifest: ReportManifest | undefined;
  if (options.manifest && outputs.length > 0) {
    const first = outputs[0].path;
    const extension = extname(first).toLowerCase();
    const base = ['.html', '.htm', '.pdf', '.docx'].includes(extension) ? first.slice(0, -extension.length) : first;
    manifestPath = `${base}.manifest.json`;
    manifest = {
      tool: 'flowdoc',
      version: VERSION,
      input: { path: basename(inputPath), bytes: Buffer.byteLength(raw), sha256: sha256(raw) },
      metadata: prepared.meta,
      options: {
        theme: prepared.entry.id,
        title: prepared.title,
        formats,
        allowRawHtml: options.allowRawHtml === true,
        noScript: options.noScript === true,
        redact: options.redact ?? [],
        ...(options.redact && options.redact.length > 0 ? { redactPlaceholder: options.redactPlaceholder || DEFAULT_REDACT_PLACEHOLDER } : {}),
        offline: options.offline === true,
        lang: prepared.lang,
        shiftHeadingLevelBy: options.shiftHeadingLevelBy ?? 0,
      },
      outputs: outputs.map((output) => ({
        format: output.format,
        path: relative(dirname(manifestPath!), output.path).replace(/\\/g, '/'),
        bytes: output.bytes,
        sha256: output.sha256,
      })),
    };
    mkdirSync(dirname(manifestPath), { recursive: true });
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  }

  return {
    output: outputs[0]?.path ?? '',
    bytes: outputs[0]?.bytes ?? 0,
    html: prepared.html,
    outputs,
    manifestPath,
    manifest,
  };
}
