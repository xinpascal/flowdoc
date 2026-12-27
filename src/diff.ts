import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { themePresetDots, themeToggleButton } from './html.js';
import { splitFrontmatter } from './markdown.js';
import { resolveSiteThemes, themeCatalogCss } from './themes.js';

const asset = (name: string): string => readFileSync(fileURLToPath(new URL(`../assets/${name}`, import.meta.url)), 'utf8');

export interface DiffLine {
  type: 'equal' | 'add' | 'remove';
  oldLine?: number;
  newLine?: number;
  text: string;
}

export interface DiffHunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
}

export interface MetadataChange {
  field: string;
  before: string;
  after: string;
}

export interface ReportDiff {
  oldPath: string;
  newPath: string;
  oldTitle?: string;
  newTitle?: string;
  metadata: MetadataChange[];
  stats: { added: number; removed: number; unchanged: number };
  identical: boolean;
  hunks: DiffHunk[];
  blocks: Array<{ kind: string; status: 'added' | 'removed' }>;
}

interface RawOp {
  type: 'equal' | 'add' | 'remove';
  text: string;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, stableValue(record[key])]));
  }
  return value;
}

function flattenValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(stableValue(value));
}

function metadataDiff(oldData: Record<string, unknown>, newData: Record<string, unknown>): MetadataChange[] {
  const keys = [...new Set([...Object.keys(oldData), ...Object.keys(newData)])].sort();
  const changes: MetadataChange[] = [];
  for (const field of keys) {
    const before = flattenValue(oldData[field]);
    const after = flattenValue(newData[field]);
    if (before !== after) changes.push({ field, before, after });
  }
  return changes;
}

function frontmatterOffset(source: string): number {
  const match = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(source);
  if (!match) return 0;
  return match[0].split('\n').length - 1;
}

function bodyLines(source: string): string[] {
  const { body } = splitFrontmatter(source);
  if (body === '') return [];
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function myersDiff(a: string[], b: string[]): RawOp[] {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];
  if (n === 0) return b.map((text) => ({ type: 'add' as const, text }));
  if (m === 0) return a.map((text) => ({ type: 'remove' as const, text }));

  const max = n + m;
  const offset = max;
  const v = new Array<number>(2 * max + 1).fill(0);
  const trace: number[][] = [];
  outer: for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) x = v[offset + k + 1];
      else x = v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) break outer;
    }
  }

  const reversed: RawOp[] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const snapshot = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && snapshot[offset + k - 1] < snapshot[offset + k + 1]) ? k + 1 : k - 1;
    const prevX = snapshot[offset + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      reversed.push({ type: 'equal', text: a[x - 1] });
      x--;
      y--;
    }
    if (d === 0) break;
    if (x === prevX) {
      reversed.push({ type: 'add', text: b[y - 1] });
      y--;
    } else {
      reversed.push({ type: 'remove', text: a[x - 1] });
      x--;
    }
  }
  while (x > 0 && y > 0) {
    reversed.push({ type: 'equal', text: a[x - 1] });
    x--;
    y--;
  }
  while (x > 0) {
    reversed.push({ type: 'remove', text: a[x - 1] });
    x--;
  }
  while (y > 0) {
    reversed.push({ type: 'add', text: b[y - 1] });
    y--;
  }
  return reversed.reverse();
}

function buildHunks(ops: RawOp[], oldOffset: number, newOffset: number, context = 3): DiffHunk[] {
  const changed: number[] = [];
  ops.forEach((op, index) => {
    if (op.type !== 'equal') changed.push(index);
  });
  if (changed.length === 0) return [];

  const groups: Array<{ start: number; end: number }> = [];
  let start = Math.max(0, changed[0] - context);
  let end = Math.min(ops.length, changed[0] + 1 + context);
  for (const index of changed.slice(1)) {
    if (index - (end - 1) <= context * 2) {
      end = Math.min(ops.length, index + 1 + context);
    } else {
      groups.push({ start, end });
      start = Math.max(0, index - context);
      end = Math.min(ops.length, index + 1 + context);
    }
  }
  groups.push({ start, end });

  const hunks: DiffHunk[] = [];
  for (const group of groups) {
    let oldLineCount = 0;
    let newLineCount = 0;
    for (let i = 0; i < group.start; i++) {
      if (ops[i].type !== 'add') oldLineCount++;
      if (ops[i].type !== 'remove') newLineCount++;
    }
    let oldStart = oldOffset + oldLineCount + 1;
    let newStart = newOffset + newLineCount + 1;
    let oldCount = 0;
    let newCount = 0;
    const lines: DiffLine[] = [];
    for (let i = group.start; i < group.end; i++) {
      const op = ops[i];
      if (op.type === 'equal') {
        oldLineCount++;
        newLineCount++;
        oldCount++;
        newCount++;
        lines.push({ type: 'equal', oldLine: oldOffset + oldLineCount, newLine: newOffset + newLineCount, text: op.text });
      } else if (op.type === 'remove') {
        oldLineCount++;
        oldCount++;
        lines.push({ type: 'remove', oldLine: oldOffset + oldLineCount, text: op.text });
      } else {
        newLineCount++;
        newCount++;
        lines.push({ type: 'add', newLine: newOffset + newLineCount, text: op.text });
      }
    }
    if (oldCount === 0) oldStart = Math.max(0, oldStart - 1);
    if (newCount === 0) newStart = Math.max(0, newStart - 1);
    hunks.push({ oldStart, oldCount, newStart, newCount, lines });
  }
  return hunks;
}

function reportBlockKinds(source: string): string[] {
  const kinds: string[] = [];
  for (const line of source.replace(/\r\n/g, '\n').split('\n')) {
    const match = /^\s{0,3}:::\s*([a-zA-Z][\w-]*)/.exec(line);
    if (!match) continue;
    const kind = match[1].toLowerCase();
    if (['summary', 'status', 'metrics', 'actions', 'decision', 'details', 'evidence', 'datatable', 'chart', 'risk', 'assumption', 'limitation', 'figure', 'table'].includes(kind)) kinds.push(kind);
  }
  return kinds;
}

export function diffReports(oldInput: string, newInput: string): ReportDiff {
  const oldRaw = readFileSync(oldInput, 'utf8');
  const newRaw = readFileSync(newInput, 'utf8');
  const oldSplit = splitFrontmatter(oldRaw);
  const newSplit = splitFrontmatter(newRaw);
  const oldMeta = oldSplit.data as Record<string, unknown>;
  const newMeta = newSplit.data as Record<string, unknown>;
  const oldLines = bodyLines(oldRaw);
  const newLines = bodyLines(newRaw);
  const ops = myersDiff(oldLines, newLines);
  const hunks = buildHunks(ops, frontmatterOffset(oldRaw), frontmatterOffset(newRaw));
  const added = ops.filter((op) => op.type === 'add').length;
  const removed = ops.filter((op) => op.type === 'remove').length;
  const unchanged = ops.filter((op) => op.type === 'equal').length;
  const metadata = metadataDiff(oldMeta, newMeta);

  const oldBlocks = reportBlockKinds(oldRaw);
  const newBlocks = reportBlockKinds(newRaw);
  const oldCounts = new Map<string, number>();
  const newCounts = new Map<string, number>();
  for (const kind of oldBlocks) oldCounts.set(kind, (oldCounts.get(kind) ?? 0) + 1);
  for (const kind of newBlocks) newCounts.set(kind, (newCounts.get(kind) ?? 0) + 1);
  const blocks: ReportDiff['blocks'] = [];
  for (const kind of [...new Set([...oldBlocks, ...newBlocks])]) {
    const before = oldCounts.get(kind) ?? 0;
    const after = newCounts.get(kind) ?? 0;
    if (after > before) for (let i = 0; i < after - before; i++) blocks.push({ kind, status: 'added' });
    if (before > after) for (let i = 0; i < before - after; i++) blocks.push({ kind, status: 'removed' });
  }

  const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
  return {
    oldPath: oldInput,
    newPath: newInput,
    oldTitle: text(oldMeta.title),
    newTitle: text(newMeta.title),
    metadata,
    stats: { added, removed, unchanged },
    identical: metadata.length === 0 && added === 0 && removed === 0 && blocks.length === 0,
    hunks,
    blocks,
  };
}

export function renderDiffText(diff: ReportDiff): string {
  const lines: string[] = [];
  if (diff.metadata.length > 0) {
    lines.push('# Metadata changes');
    for (const change of diff.metadata) {
      if (change.before !== '') lines.push(`- ${change.field}: ${change.before}`);
      if (change.after !== '') lines.push(`+ ${change.field}: ${change.after}`);
      if (change.before === '' && change.after === '') lines.push(`~ ${change.field}`);
    }
    lines.push('');
  }
  if (diff.blocks.length > 0) {
    lines.push('# Report blocks');
    for (const block of diff.blocks) lines.push(`${block.status === 'added' ? '+' : '-'} :::${block.kind}`);
    lines.push('');
  }
  if (diff.hunks.length === 0) {
    if (lines.length === 0) return 'No changes.\n';
    return `${lines.join('\n').trimEnd()}\n\nContent unchanged.\n`;
  }
  lines.push(`--- ${diff.oldPath}`, `+++ ${diff.newPath}`);
  for (const hunk of diff.hunks) {
    lines.push(`@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@`);
    for (const line of hunk.lines) {
      const sign = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
      lines.push(`${sign}${line.text}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

export interface DiffHtmlOptions {
  theme?: string;
  title?: string;
  baseDir?: string;
  lang?: string;
}

export function renderDiffHtml(diff: ReportDiff, options: DiffHtmlOptions = {}): string {
  const catalog = resolveSiteThemes(undefined, options.theme, options.baseDir ?? dirname(diff.newPath), process.cwd());
  const entry = catalog.entries.find((item) => item.id === catalog.defaultId)!;
  const oldName = basename(diff.oldPath);
  const newName = basename(diff.newPath);
  const title = options.title?.trim() || `Changes: ${oldName} → ${newName}`;
  const presetIds = catalog.entries.map((item) => item.id).join(',');
  const css = `${asset('site.css')}\n${themeCatalogCss(catalog.entries)}\n${asset('diff.css')}`;
  const js = asset('site.js').replace(/<\/script/gi, '<\\/script');

  const metaRows = diff.metadata
    .map((change) => {
      const rowClass = change.before === '' ? 'diff-meta-added' : change.after === '' ? 'diff-meta-removed' : 'diff-meta-changed';
      return `<tr class="${rowClass}"><th scope="row">${escapeHtml(change.field)}</th><td class="diff-meta-before">${escapeHtml(change.before || '—')}</td><td class="diff-meta-after">${escapeHtml(change.after || '—')}</td></tr>`;
    })
    .join('');
  const metadataHtml = diff.metadata.length > 0
    ? `<section class="diff-section"><h2>Metadata</h2><div class="diff-meta-wrap"><table class="diff-meta-table"><thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>${metaRows}</tbody></table></div></section>`
    : '';

  const blocksHtml = diff.blocks.length > 0
    ? `<section class="diff-section"><h2>Report blocks</h2><ul class="diff-block-list">${diff.blocks
        .map((block) => `<li class="diff-block-${block.status}"><span class="diff-block-sign">${block.status === 'added' ? '+' : '−'}</span> <code>:::${escapeHtml(block.kind)}</code></li>`)
        .join('')}</ul></section>`
    : '';

  const hunksHtml = diff.hunks
    .map((hunk) => {
      const rows = hunk.lines
        .map((line) => {
          const sign = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
          const text = line.text === '' ? ' ' : escapeHtml(line.text);
          return `<div class="diff-line diff-line-${line.type}"><span class="diff-line-num">${line.oldLine ?? ''}</span><span class="diff-line-num">${line.newLine ?? ''}</span><span class="diff-line-sign">${sign}</span><span class="diff-line-text">${text}</span></div>`;
        })
        .join('');
      return `<div class="diff-hunk"><div class="diff-hunk-header">@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@</div><div class="diff-lines">${rows}</div></div>`;
    })
    .join('');
  const contentHtml = diff.hunks.length > 0
    ? `<section class="diff-section"><h2>Content</h2>${hunksHtml}</section>`
    : `<section class="diff-section"><h2>Content</h2><p class="diff-empty">${diff.identical ? 'No changes detected.' : 'Content unchanged.'}</p></section>`;

  return `<!doctype html>
<html lang="${escapeHtml(options.lang?.trim() || 'en')}" data-theme="light" data-theme-default="${escapeHtml(entry.id)}" data-theme-presets="${escapeHtml(presetIds)}" data-theme-preset="${escapeHtml(entry.id)}">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark light" />
<title>${escapeHtml(title)}</title>
<style>${css}</style>
<script>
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
</head>
<body class="report-page diff-page">
<div class="report-tools">${themePresetDots(catalog.entries, entry.id)}${themeToggleButton()}</div>
<main class="report-shell">
  <header class="report-cover">
    <div class="report-eyebrow-row"><span class="badge">${diff.identical ? 'no changes' : 'diff'}</span><span class="report-eyebrow">${escapeHtml(oldName)} → ${escapeHtml(newName)}</span></div>
    <h1>Report changes</h1>
    <p class="report-description">${escapeHtml(oldName)} → ${escapeHtml(newName)}</p>
    <dl class="report-meta">
      <div><dt>Added</dt><dd class="diff-stat-add">+${diff.stats.added}</dd></div>
      <div><dt>Removed</dt><dd class="diff-stat-remove">−${diff.stats.removed}</dd></div>
      <div><dt>Metadata</dt><dd>${diff.metadata.length} field${diff.metadata.length === 1 ? '' : 's'}</dd></div>
      <div><dt>Unchanged</dt><dd>${diff.stats.unchanged} line${diff.stats.unchanged === 1 ? '' : 's'}</dd></div>
    </dl>
  </header>
  ${metadataHtml}
  ${blocksHtml}
  ${contentHtml}
</main>
<script>${js}</script>
</body>
</html>
`;
}
