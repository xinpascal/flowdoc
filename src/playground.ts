import type { Code, Nodes } from 'mdast';
import { plainText } from './markdown.js';
import { relativeHref } from './site.js';
import type { ParsedDoc, SiteModel } from './types.js';

export interface PlaygroundSample {
  label: string;
  source: string;
}

export interface PlaygroundSamples {
  samples: PlaygroundSample[];
  index: Map<Code, number>;
}

const sampleCache = new WeakMap<SiteModel, PlaygroundSamples>();

function collectNested(node: Nodes, doc: ParsedDoc, heading: string, result: PlaygroundSamples): void {
  if (node.type === 'code') {
    const code = node as Code;
    if ((code.lang ?? '').trim().toLowerCase() === 'mermaid') {
      const index = result.samples.length;
      result.samples.push({ label: heading ? `${doc.title} · ${heading}` : doc.title, source: code.value });
      result.index.set(code, index);
    }
    return;
  }
  if (node.type === 'heading') return;
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children as Nodes[]) collectNested(child, doc, heading, result);
  }
}

export function mermaidSamples(site: SiteModel): PlaygroundSamples {
  const cached = sampleCache.get(site);
  if (cached) return cached;
  const result: PlaygroundSamples = { samples: [], index: new Map() };
  for (const doc of site.docs) {
    let heading = '';
    for (const child of doc.mdast.children as Nodes[]) {
      if (child.type === 'heading') {
        heading = plainText(child).trim();
        continue;
      }
      collectNested(child, doc, heading, result);
    }
  }
  sampleCache.set(site, result);
  return result;
}

const esc = (value: string): string => value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

const THEME_ICONS = `
  <svg class="theme-icon theme-icon-system" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"></rect><line x1="8" x2="16" y1="21" y2="21"></line><line x1="12" x2="12" y1="17" y2="21"></line></svg>
  <svg class="theme-icon theme-icon-light" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
  <svg class="theme-icon theme-icon-dark" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>
`;

function themePicker(site: SiteModel): string {
  const dots = site.themes
    .map((entry) => {
      const label = esc(entry.label);
      const selected = entry.id === site.defaultTheme;
      return `<button type="button" class="theme-dot" data-theme-option="${esc(entry.id)}" aria-pressed="${selected}" title="${label}" aria-label="Theme: ${label}"></button>`;
    })
    .join('');
  return `<div class="theme-dots" role="group" aria-label="Color theme preset">${dots}</div>`;
}

function themeButton(): string {
  return `<button class="theme-toggle" type="button" data-theme-toggle title="Color theme: System" aria-label="Color theme: System">${THEME_ICONS}<span class="theme-label"><span class="theme-label-system">System</span><span class="theme-label-light">Light</span><span class="theme-label-dark">Dark</span></span></button>`;
}

export function renderPlaygroundHtml(site: SiteModel): string {
  const samples = mermaidSamples(site).samples;
  const homeTarget = site.home ?? site.docs[0];
  const homeHref = homeTarget ? relativeHref('playground.html', homeTarget.outFile) : './';
  const presetIds = site.themes.map((entry) => entry.id).join(',');
  const sampleOptions = samples
    .map((sample, index) => `<option value="${index}">${esc(sample.label)}</option>`)
    .join('');
  const samplesJson = JSON.stringify(samples).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" data-theme-default="${esc(site.defaultTheme)}" data-theme-presets="${esc(presetIds)}" data-theme-preset="${esc(site.defaultTheme)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark light" />
<title>Playground · ${esc(site.title)}</title>
<link rel="stylesheet" href="assets/site.css" />
<link rel="stylesheet" href="assets/theme.css" />
<link rel="stylesheet" href="assets/playground.css" />
<script>
(() => {
  let pref = 'system';
  try {
    const saved = localStorage.getItem('docs-cli:theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') pref = saved;
  } catch {}
  const light = pref === 'system' ? matchMedia('(prefers-color-scheme: light)').matches : pref === 'light';
  const root = document.documentElement;
  root.dataset.theme = light ? 'light' : 'dark';
  root.dataset.themePreference = pref;
  const presets = (root.dataset.themePresets || '').split(',').filter(Boolean);
  let preset = root.dataset.themeDefault || presets[0] || '';
  try {
    const savedPreset = localStorage.getItem('docs-cli:theme-preset');
    if (savedPreset && presets.includes(savedPreset)) preset = savedPreset;
  } catch {}
  root.dataset.themePreset = preset;
})();
</script>
</head>
<body class="playground-page">
<header class="playground-header">
  <a class="brand" href="${esc(homeHref)}">${esc(site.title)}</a>
  <span class="playground-sep" aria-hidden="true">/</span>
  <h1 class="playground-title">Playground</h1>
  <span class="playground-spacer"></span>
  ${themePicker(site)}${themeButton()}
</header>
<main class="playground-main">
  <section class="playground-panel playground-editor-panel" aria-label="Mermaid source">
    <div class="playground-toolbar">
      <label class="playground-sample-label" for="playground-sample">Sample
        <select id="playground-sample">
          <option value="">Custom</option>
          ${sampleOptions}
        </select>
      </label>
      <span class="playground-spacer"></span>
      <button type="button" id="playground-clear">Clear</button>
      <button type="button" id="playground-copy-source">Copy source</button>
    </div>
    <textarea id="playground-source" class="playground-source" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="Mermaid source"></textarea>
  </section>
  <section class="playground-panel playground-preview-panel" aria-label="Diagram preview">
    <div class="playground-toolbar">
      <span id="playground-status" class="playground-status" role="status" aria-live="polite"></span>
      <button type="button" id="playground-copy-svg">Copy SVG</button>
      <button type="button" id="playground-download-svg">Download SVG</button>
    </div>
    <div id="playground-canvas" class="playground-canvas" data-pele-theme="auto">
      <p class="playground-empty">Loading…</p>
    </div>
  </section>
</main>
<script type="application/json" id="playground-samples">${samplesJson}</script>
<script src="assets/site.js" defer></script>
<script src="assets/pele.global.js" defer></script>
<script src="assets/playground.js" defer></script>
</body>
</html>
`;
}
