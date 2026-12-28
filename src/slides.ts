import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Root } from 'mdast';
import type { Browser } from 'playwright-core';
import { dataUrlFor } from './assets.js';
import { launchBrowser } from './browser.js';
import { escapeHtml, renderMarkdownHtml, themePresetDots, themeToggleButton } from './html.js';
import { collectHeadings, parseDocFile, splitFrontmatter } from './markdown.js';
import { applyRedaction, DEFAULT_REDACT_PLACEHOLDER, redactData, validateRedactPatterns } from './redact.js';
import { isSafeLinkUrl } from './sanitize.js';
import { parseReportMetadata } from './reportMeta.js';
import { sourceAnchorId } from './xrefs.js';
import { resolveSiteThemes, themeCatalogCss } from './themes.js';
import type { ParsedDoc } from './types.js';
import { VERSION } from './version.js';

const asset = (name: string): string => readFileSync(fileURLToPath(new URL(`../assets/${name}`, import.meta.url)), 'utf8');

export type SlidesFormat = 'html' | 'pdf';

export interface SlidesBuildOptions {
  input: string;
  out?: string;
  theme?: string;
  title?: string;
  formats?: SlidesFormat[];
  allowRawHtml?: boolean;
  noScript?: boolean;
  redact?: string[];
  redactPlaceholder?: string;
  offline?: boolean;
  manifest?: boolean;
  assetRoot?: string;
  lang?: string;
  shiftHeadingLevelBy?: number;
}

export interface SlidesOutput {
  format: SlidesFormat;
  path: string;
  bytes: number;
  sha256: string;
}

export interface SlidesManifest {
  tool: 'flowdoc';
  version: string;
  input: { path: string; bytes: number; sha256: string };
  metadata: Record<string, unknown>;
  options: {
    theme: string;
    title: string;
    formats: SlidesFormat[];
    allowRawHtml: boolean;
    noScript: boolean;
    redact: string[];
    redactPlaceholder?: string;
    offline: boolean;
    lang: string;
    shiftHeadingLevelBy: number;
  };
  slides: number;
  outputs: Array<{ format: SlidesFormat; path: string; bytes: number; sha256: string }>;
}

export interface SlidesBuildResult {
  output: string;
  bytes: number;
  html: string;
  outputs: SlidesOutput[];
  slides: number;
  manifestPath?: string;
  manifest?: SlidesManifest;
}

export interface RenderSlidesOptions {
  theme?: string;
  title?: string;
  allowRawHtml?: boolean;
  noScript?: boolean;
  redact?: string[];
  redactPlaceholder?: string;
  offline?: boolean;
  assetRoot?: string;
  lang?: string;
  shiftHeadingLevelBy?: number;
}

const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

function splitSlides(doc: ParsedDoc): ParsedDoc[] {
  const groups: Array<ParsedDoc['mdast']['children']> = [];
  let current: ParsedDoc['mdast']['children'] = [];
  for (const child of doc.mdast.children as ParsedDoc['mdast']['children']) {
    if (child.type === 'thematicBreak') {
      if (current.length > 0) groups.push(current);
      current = [];
    } else {
      current.push(child);
    }
  }
  if (current.length > 0) groups.push(current);
  if (groups.length === 0) groups.push([]);
  return groups.map((children, index) => {
    const mdast: Root = { type: 'root', children: children as Root['children'] };
    const { headings, headingIds } = collectHeadings(mdast);
    return {
      ...doc,
      slug: `${doc.slug}-slide-${index + 1}`,
      mdast,
      headings,
      headingIds,
      headingNumbers: new Map(),
      titleNumber: undefined,
    };
  });
}

export function renderSlidesHtml(inputPath: string, rawInput: string, options: RenderSlidesOptions = {}): { html: string; title: string; slides: number } {
  validateRedactPatterns(options.redact ?? []);
  const placeholder = options.redactPlaceholder || DEFAULT_REDACT_PLACEHOLDER;
  const { data: rawData, body: rawBody } = splitFrontmatter(rawInput);
  const data = redactData(rawData as Record<string, unknown>, options.redact, placeholder);
  const bodyContent = applyRedaction(rawBody, options.redact, placeholder);
  const meta = parseReportMetadata(data);
  const slug = basename(inputPath).replace(/\.md$/i, '');
  const doc = parseDocFile(inputPath, bodyContent, slug, `${slug}.html`, false, { shiftHeadingLevelBy: options.shiftHeadingLevelBy });
  doc.assetRoot = options.assetRoot ? resolve(options.assetRoot) : dirname(resolve(inputPath));
  const catalog = resolveSiteThemes(undefined, options.theme, dirname(inputPath), process.cwd());
  const entry = catalog.entries.find((item) => item.id === catalog.defaultId)!;
  const explicitTitle = options.title?.trim() || doc.headingTitle || meta.title;
  const title = explicitTitle || doc.title || slug;
  const lang = options.lang?.trim() || meta.lang || 'en';
  const slideDocs = splitSlides(doc);
  const presetIds = catalog.entries.map((item) => item.id).join(',');
  const css = `${asset('site.css')}\n${themeCatalogCss(catalog.entries)}\n${asset('slides.css')}`;
  const imgSrc = options.offline ? "img-src data: blob: 'self' file:" : "img-src data: blob: https: http: 'self' file:";
  const csp = options.noScript
    ? `default-src 'none'; style-src 'unsafe-inline'; ${imgSrc}; font-src data:; script-src 'none'; base-uri 'none'; form-action 'none'`
    : `default-src 'none'; style-src 'unsafe-inline'; ${imgSrc}; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;

  const agentParts = meta.agent ? [meta.agent.name, meta.agent.model, meta.agent.runId ? `run ${meta.agent.runId}` : undefined].filter(Boolean) : [];
  const eyebrow = meta.organization || meta.audience || '';
  const cover = explicitTitle
    ? `<section class="slide slide-cover is-active" data-slide="0"><div class="slide-inner">
${eyebrow ? `<p class="slide-eyebrow">${escapeHtml(eyebrow)}</p>` : ''}
<h1>${escapeHtml(title)}</h1>
${meta.description ? `<p class="slide-subtitle">${escapeHtml(meta.description)}</p>` : ''}
${agentParts.length > 0 ? `<p class="slide-meta">${escapeHtml(agentParts.join(' · '))}</p>` : ''}
</div></section>`
    : '';

  const renderedSlides = slideDocs
    .map((slideDoc, index) => ({
      index,
      body: renderMarkdownHtml(slideDoc, {
        imageSrc: dataUrlFor,
        lazyImages: false,
        headingNumbers: false,
        headingIdPrefix: `slide-${index + 1}-`,
        allowRawHtml: options.allowRawHtml,
        blockRemoteImages: options.offline,
        sources: meta.sources,
      }),
    }))
    .filter((slide) => !explicitTitle || slide.body.trim().length > 0);
  const contentSlides = renderedSlides
    .map((slide, position) => {
      const active = !explicitTitle && position === 0 ? ' is-active' : '';
      return `<section class="slide${active}" data-slide="${position + 1}"><div class="slide-inner markdown-doc">
${slide.body}
</div></section>`;
    })
    .join('\n');
  const sourcesSlide = meta.sources?.length
    ? `<section class="slide slide-sources"><div class="slide-inner markdown-doc"><h2>Sources</h2><ol class="slide-sources-list">${meta.sources
        .map((source, index) => {
          const label = escapeHtml(source.title || source.id || source.href || 'Source');
          const idAttr = source.id ? ` id="${escapeHtml(sourceAnchorId(source.id))}"` : '';
          const href = source.href && isSafeLinkUrl(source.href) ? source.href : undefined;
          const body = href ? `<a href="${escapeHtml(href)}">${label}</a>` : label;
          const hrefNote = href && source.title ? ` <span class="slide-source-href">${escapeHtml(href)}</span>` : '';
          return `<li${idAttr}><span class="report-source-number">[${index + 1}]</span> ${body}${hrefNote}</li>`;
        })
        .join('')}</ol></div></section>`
    : '';
  const total = (explicitTitle ? 1 : 0) + renderedSlides.length + (sourcesSlide ? 1 : 0);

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
  const deckScript = options.noScript ? '' : `<script>
(() => {
  const slides = [...document.querySelectorAll('.slide')];
  if (slides.length === 0) return;
  const counter = document.querySelector('[data-slide-counter]');
  const progress = document.querySelector('[data-slide-progress]');
  let index = 0;
  const fromHash = () => {
    const match = /^#(\\d+)$/.exec(location.hash);
    if (match) {
      const value = Number(match[1]);
      if (Number.isInteger(value) && value >= 1 && value <= slides.length) index = value - 1;
    }
  };
  const show = (next, updateHash = true) => {
    index = Math.max(0, Math.min(slides.length - 1, next));
    slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
    if (counter) counter.textContent = String(index + 1) + ' / ' + String(slides.length);
    if (progress) progress.style.width = String(((index + 1) / slides.length) * 100) + '%';
    if (updateHash) {
      try { history.replaceState(null, '', '#' + String(index + 1)); } catch {}
    }
  };
  fromHash();
  show(index, false);
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
      event.preventDefault();
      show(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      show(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      show(slides.length - 1);
    } else if (event.key === 'f' || event.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen?.().catch(() => {});
    }
  });
  document.querySelectorAll('[data-slide-prev]').forEach((button) => button.addEventListener('click', () => show(index - 1)));
  document.querySelectorAll('[data-slide-next]').forEach((button) => button.addEventListener('click', () => show(index + 1)));
  window.addEventListener('hashchange', () => { fromHash(); show(index, false); });
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    if (!link) return;
    const id = decodeURIComponent((link.getAttribute('href') || '').slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    const slide = target ? target.closest('.slide') : null;
    if (slide) {
      event.preventDefault();
      show(slides.indexOf(slide));
    }
  });
  const dots = [...document.querySelectorAll('[data-theme-option]')];
  const applyPreset = (id, persist) => {
    if (!dots.some((dot) => dot.dataset.themeOption === id)) return;
    document.documentElement.dataset.themePreset = id;
    dots.forEach((dot) => dot.setAttribute('aria-pressed', String(dot.dataset.themeOption === id)));
    if (persist) { try { localStorage.setItem('flowdoc:theme-preset', id); } catch {} }
  };
  dots.forEach((dot) => dot.addEventListener('click', () => applyPreset(dot.dataset.themeOption, true)));
  const themeToggle = document.querySelector('[data-theme-toggle]');
  if (themeToggle) {
    const order = ['system', 'light', 'dark'];
    const labels = { system: 'System', light: 'Light', dark: 'Dark' };
    const applyTheme = (pref, persist) => {
      if (persist) { try { localStorage.setItem('flowdoc:theme', pref); } catch {} }
      const light = pref === 'system' ? matchMedia('(prefers-color-scheme: light)').matches : pref === 'light';
      document.documentElement.dataset.theme = light ? 'light' : 'dark';
      document.documentElement.dataset.themePreference = pref;
      const label = 'Color theme: ' + labels[pref];
      themeToggle.title = label;
      themeToggle.setAttribute('aria-label', label);
    };
    applyTheme(document.documentElement.dataset.themePreference || 'system', false);
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.dataset.themePreference || 'system';
      applyTheme(order[(order.indexOf(current) + 1) % order.length], true);
    });
  }
})();
</script>`;

  const nav = options.noScript
    ? ''
    : `<div class="slides-progress" aria-hidden="true"><span data-slide-progress></span></div>
<nav class="slides-nav" aria-label="Slides">
  <button type="button" data-slide-prev aria-label="Previous slide">←</button>
  <span class="slides-counter" data-slide-counter role="status">1 / ${total}</span>
  <button type="button" data-slide-next aria-label="Next slide">→</button>
</nav>`;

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
<body class="slides-page${options.noScript ? ' no-script' : ''}">
${options.noScript ? '' : `<div class="slides-tools">${themePresetDots(catalog.entries, entry.id)}${themeToggleButton()}</div>`}
<main class="slides-deck">
${cover}
${contentSlides}
${sourcesSlide}
</main>
${nav}
${deckScript}
</body>
</html>
`;
  return { html, title, slides: total };
}

function resolveSlidesOutputPaths(out: string | undefined, formats: SlidesFormat[]): Record<SlidesFormat, string> {
  const fallback = formats.length === 1 ? `slides.${formats[0]}` : 'slides';
  const rawOut = out ?? fallback;
  const target = resolve(rawOut);
  const dirLike = rawOut.endsWith('/') || rawOut.endsWith('\\') || (existsSync(target) && statSync(target).isDirectory()) || !extname(target);
  if (dirLike) {
    return Object.fromEntries(formats.map((format) => [format, join(target, `slides.${format}`)])) as Record<SlidesFormat, string>;
  }
  const extension = extname(target).toLowerCase();
  if (formats.length === 1 && extension === `.${formats[0]}`) {
    return { [formats[0]]: target } as Record<SlidesFormat, string>;
  }
  const base = ['.html', '.htm', '.pdf'].includes(extension) ? target.slice(0, -extension.length) : target;
  return Object.fromEntries(formats.map((format) => [format, `${base}.${format}`])) as Record<SlidesFormat, string>;
}

async function writeSlidesPdf(html: string, outPath: string, browser: Browser): Promise<void> {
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
    const pdf = await page.pdf({
      width: '13.333in',
      height: '7.5in',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    writeFileSync(outPath, pdf);
  } finally {
    await page.close();
  }
}

export async function buildSlides(options: SlidesBuildOptions): Promise<SlidesBuildResult> {
  const inputPath = resolve(options.input);
  if (!existsSync(inputPath) || !statSync(inputPath).isFile()) {
    throw new Error(`flowdoc slides expects a Markdown file: ${options.input}`);
  }
  if (!/\.md$/i.test(inputPath)) {
    throw new Error(`flowdoc slides expects a Markdown file: ${options.input}`);
  }
  const formats: SlidesFormat[] = [...new Set(options.formats?.length ? options.formats : ['html' as SlidesFormat])];
  const raw = readFileSync(inputPath, 'utf8');
  const rendered = renderSlidesHtml(inputPath, raw, options);
  const paths = resolveSlidesOutputPaths(options.out, formats);
  const outputs: SlidesOutput[] = [];
  let browser: Browser | undefined;
  try {
    if (formats.includes('pdf')) browser = await launchBrowser();
    for (const format of formats) {
      const path = paths[format];
      mkdirSync(dirname(path), { recursive: true });
      if (format === 'html') {
        writeFileSync(path, rendered.html);
        const data = Buffer.from(rendered.html);
        outputs.push({ format, path, bytes: data.length, sha256: sha256(data) });
      } else {
        await writeSlidesPdf(rendered.html, path, browser!);
        const data = readFileSync(path);
        outputs.push({ format, path, bytes: data.length, sha256: sha256(data) });
      }
    }
  } finally {
    await browser?.close();
  }
  let manifestPath: string | undefined;
  let manifest: SlidesManifest | undefined;
  if (options.manifest && outputs.length > 0) {
    const first = outputs[0].path;
    const extension = extname(first).toLowerCase();
    const base = ['.html', '.htm', '.pdf'].includes(extension) ? first.slice(0, -extension.length) : first;
    manifestPath = `${base}.manifest.json`;
    const { data: rawData } = splitFrontmatter(raw);
    const data = redactData(rawData as Record<string, unknown>, options.redact, options.redactPlaceholder || DEFAULT_REDACT_PLACEHOLDER);
    const catalog = resolveSiteThemes(undefined, options.theme, dirname(inputPath), process.cwd());
    const entry = catalog.entries.find((item) => item.id === catalog.defaultId)!;
    manifest = {
      tool: 'flowdoc',
      version: VERSION,
      input: { path: basename(inputPath), bytes: Buffer.byteLength(raw), sha256: sha256(raw) },
      metadata: data,
      options: {
        theme: entry.id,
        title: rendered.title,
        formats,
        allowRawHtml: options.allowRawHtml === true,
        noScript: options.noScript === true,
        redact: options.redact ?? [],
        ...(options.redact && options.redact.length > 0 ? { redactPlaceholder: options.redactPlaceholder || DEFAULT_REDACT_PLACEHOLDER } : {}),
        offline: options.offline === true,
        lang: rendered.html.match(/<html lang="([^"]*)"/)?.[1] ?? 'en',
        shiftHeadingLevelBy: options.shiftHeadingLevelBy ?? 0,
      },
      slides: rendered.slides,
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
    html: rendered.html,
    outputs,
    slides: rendered.slides,
    manifestPath,
    manifest,
  };
}
