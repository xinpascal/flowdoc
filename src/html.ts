import type { Blockquote, Code, Heading, Image, Link, List, ListItem, Nodes, Paragraph, Table, TableCell, TableRow } from 'mdast';
import { parseCodeMeta } from './codeMeta.js';
import { ADMONITION_LABELS, asAdmonition, asBadge, asCritic, asFile, asGallery, asPluginBlock, asReportBlock, asScript, asTabs, asXref, getBlockPlugin, isToc, type AdmonitionNode, type CriticNode, type FileNode, type GalleryNode, type ReportBlockNode, type TabsNode } from './extensions.js';
import { fileTypeInfo, formatFileSize } from './fileCard.js';
import { chartSizeAttr, renderChartSvg } from './chart.js';
import { dataTableFromMarkdownTable, loadDataTable, type DataTable } from './dataTable.js';
import { isRemoteUrl, isSafeImageUrl, isSafeLinkUrl, sanitizeRawHtml } from './sanitize.js';
import { addSourceXrefs, indexXrefs, type XrefState } from './xrefs.js';
import type { ReportSource } from './reportMeta.js';
import { indexFootnotes, isFootnoteDefinition, isFootnoteReference, type FootnoteState } from './footnotes.js';
import { highlightCode, highlightInline, type CodeLanguage } from './highlight.js';
import { headingLabel, plainText } from './markdown.js';
import { mathHtml } from './math.js';
import { renderMermaid } from './mermaid.js';
import { mermaidSamples } from './playground.js';
import { docByPrevNext, navSections, relativeHref } from './site.js';
import type { ParsedDoc, SiteModel } from './types.js';
import type { ThemeEntry } from './themes.js';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

export function badgeHtml(label: string): string {
  return `<span class="badge">${escapeHtml(label)}</span>`;
}

function fileCardHtml(file: FileNode, doc: ParsedDoc, options?: RenderOptions): string {
  const info = fileTypeInfo(file.name || file.href);
  const size = file.size?.trim() || formatFileSize(options?.fileSize?.(file.href, doc));
  const inner = `<span class="file-card-icon" aria-hidden="true">${escapeHtml(info.label)}</span><span class="file-card-info"><span class="file-card-name">${escapeHtml(file.name)}</span>${size ? `<span class="file-card-size">${escapeHtml(size)}</span>` : ''}</span>`;
  if (!isSafeLinkUrl(file.href)) return `<span class="file-card file-card-${info.key}">${inner}</span>`;
  const { href, external } = rewriteLink(file.href, doc);
  const linkAttrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="file-card file-card-${info.key}" href="${escapeHtml(href)}"${linkAttrs}>${inner}</a>`;
}

function paragraphFileCards(node: Nodes): FileNode[] | undefined {
  if (node.type !== 'paragraph') return undefined;
  const files: FileNode[] = [];
  for (const child of (node as Paragraph).children as Nodes[]) {
    if (child.type === 'text' && child.value.trim() === '') continue;
    const file = asFile(child);
    if (!file) return undefined;
    files.push(file);
  }
  return files.length > 0 ? files : undefined;
}

function criticHtml(critic: CriticNode): string {
  if (critic.kind === 'delete') return `<del class="critic critic-delete">${escapeHtml(critic.value ?? '')}</del>`;
  if (critic.kind === 'insert') return `<ins class="critic critic-insert">${escapeHtml(critic.value ?? '')}</ins>`;
  if (critic.kind === 'highlight') return `<mark class="critic critic-highlight">${escapeHtml(critic.value ?? '')}</mark>`;
  return `<del class="critic critic-delete">${escapeHtml(critic.oldValue ?? '')}</del><ins class="critic critic-insert">${escapeHtml(critic.newValue ?? '')}</ins>`;
}

const LANGUAGE_ALIASES: Record<string, CodeLanguage> = {
  typescript: 'ts',
  javascript: 'ts',
  js: 'ts',
  bash: 'shell',
  sh: 'shell',
  html: 'xml',
  svg: 'xml',
};

const SUPPORTED_LANGUAGES = new Set<CodeLanguage>(['mermaid', 'ts', 'shell', 'css', 'xml']);

const COPY_ICON =
  '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>';

function plainCode(code: string, highlightedLines?: ReadonlySet<number>): string {
  return code
    .split('\n')
    .map((line, index) => {
      const highlighted = highlightedLines?.has(index + 1);
      return `<span class="doc-code-line${highlighted ? ' is-highlighted' : ''}"><span class="doc-line-number" hidden>${index + 1}</span><span class="doc-code-source">${escapeHtml(line)}</span></span>`;
    })
    .join('');
}

function codeBlockHtml(node: Code): string {
  const lang = (node.lang ?? '').trim().toLowerCase();
  const { title: metaTitle, highlightedLines } = parseCodeMeta(node.meta);
  const title = metaTitle ?? (lang || 'code');
  const language = LANGUAGE_ALIASES[lang] ?? lang;
  const highlighted = SUPPORTED_LANGUAGES.has(language as CodeLanguage) && language !== 'mermaid'
    ? highlightCode(node.value, language as CodeLanguage, false, highlightedLines)
    : plainCode(node.value, highlightedLines);
  return (
    `<figure class="doc-code" data-code-block>` +
    `<figcaption><span>${escapeHtml(title)}</span><span class="doc-code-actions">` +
    `<button type="button" class="doc-code-copy" data-copy-code title="Copy code" aria-label="Copy code">${COPY_ICON}</button>` +
    `</span></figcaption>` +
    `<pre><code data-language="${escapeHtml(lang || 'text')}">${highlighted}</code></pre>` +
    `</figure>`
  );
}

function mermaidHtml(node: Code, doc: ParsedDoc, counter: { value: number }, maxWidth = 740, playgroundHref?: string): string {
  const id = `${doc.slug.replace(/[^\w-]+/g, '-')}-${counter.value++}`;
  const result = renderMermaid(node.value, `${id}-`, maxWidth);
  if (result.error) {
    return `<pre class="diagram-error" role="img" aria-label="Mermaid diagram failed to render">${escapeHtml(result.error)}</pre>`;
  }
  const label = escapeHtml(plainText(node).split('\n')[0] ?? 'Mermaid diagram');
  const action = playgroundHref
    ? `<div class="diagram-actions"><a class="diagram-playground-link" href="${escapeHtml(playgroundHref)}">Open in Playground</a></div>`
    : '';
  return `<figure class="diagram" data-pele-theme="auto" role="img" aria-label="${label}">${result.svg}${action}</figure>`;
}

function rewriteLink(url: string, doc: ParsedDoc): { href: string; external: boolean } {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) {
    const external = /^https?:\/\//i.test(url);
    return { href: url, external };
  }
  if (/^\/[^/]/.test(url)) return { href: url, external: false };
  const [pathPart, hash] = url.split('#', 2);
  let target = pathPart.replace(/\.md$/i, '.html');
  if (!target.startsWith('.') && !target.startsWith('/')) target = `./${target}`;
  if (target.endsWith('.html')) {
    const base = doc.outFile.includes('/') ? doc.outFile.slice(0, doc.outFile.lastIndexOf('/') + 1) : '';
    const resolved = new URL(target, `https://docs.local/${base}`).pathname.slice(1);
    target = relativeHref(doc.outFile, resolved);
  }
  return { href: hash === undefined ? target : `${target}#${hash}`, external: false };
}

export interface RenderOptions {
  imageSrc?: (url: string, doc: ParsedDoc) => string;
  linkHref?: (url: string, doc: ParsedDoc) => string;
  headingIdPrefix?: string;
  lazyImages?: boolean;
  diagramMaxWidth?: number;
  headingNumbers?: boolean;
  playgroundHref?: (node: Code) => string | undefined;
  fileSize?: (url: string, doc: ParsedDoc) => number | undefined;
  footnotes?: FootnoteState;
  xrefs?: XrefState;
  sources?: ReportSource[];
  allowRawHtml?: boolean;
  blockRemoteImages?: boolean;
}

const lazyImageAttr = (options?: RenderOptions): string => (options?.lazyImages === false ? '' : ' loading="lazy"');

function sanitizeHtml(content: string, doc: ParsedDoc, options?: RenderOptions): string {
  if (options?.allowRawHtml) return content;
  return sanitizeRawHtml(content, {
    blockRemoteImages: options?.blockRemoteImages,
    imageSrc: options?.imageSrc ? (url) => options.imageSrc!(url, doc) : undefined,
  });
}

export function renderInline(nodes: Nodes[], doc: ParsedDoc, options?: RenderOptions): string {
  return nodes
    .map((node) => {
      const badge = asBadge(node);
      if (badge) return badgeHtml(badge.value);
      const critic = asCritic(node);
      if (critic) return criticHtml(critic);
      const script = asScript(node);
      if (script) return script.kind === 'sub' ? `<sub>${escapeHtml(script.value)}</sub>` : `<sup>${escapeHtml(script.value)}</sup>`;
      const file = asFile(node);
      if (file) return fileCardHtml(file, doc, options);
      const xref = asXref(node);
      if (xref) {
        const entry = options?.xrefs?.byKey.get(`${xref.kind}:${xref.id}`);
        if (!entry) return escapeHtml(`[@${xref.kind}:${xref.id}]`);
        if (entry.kind === 'src') return `<a class="xref xref-source" href="#${escapeHtml(entry.anchorId)}">[${entry.number}]</a>`;
        const label = `${entry.kind === 'fig' ? 'Figure' : 'Table'} ${entry.number}`;
        return `<a class="xref" href="#${escapeHtml(entry.anchorId)}">${label}</a>`;
      }
      if (isFootnoteReference(node)) {
        const number = options?.footnotes?.numbers.get(node.identifier);
        if (number === undefined) return '';
        const prefix = options?.headingIdPrefix ?? '';
        const id = `${prefix}fn-${number}`;
        const refId = `${prefix}fnref-${number}`;
        return `<sup class="footnote-ref"><a href="#${escapeHtml(id)}" id="${escapeHtml(refId)}">[${number}]</a></sup>`;
      }
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'strong':
          return `<strong>${renderInline(node.children as Nodes[], doc, options)}</strong>`;
        case 'emphasis':
          return `<em>${renderInline(node.children as Nodes[], doc, options)}</em>`;
        case 'delete':
          return `<del>${renderInline(node.children as Nodes[], doc, options)}</del>`;
        case 'inlineCode': {
          const highlighted = highlightInline(node.value);
          return highlighted ? `<code class="inline-syntax">${highlighted}</code>` : `<code>${escapeHtml(node.value)}</code>`;
        }
        case 'inlineMath':
          return mathHtml((node as unknown as { value: string }).value, false);
        case 'break':
          return '<br />';
        case 'html':
          return sanitizeHtml(node.value, doc, options);
        case 'link': {
          const link = node as Link;
          const label = renderInline(link.children as Nodes[], doc, options);
          if (!isSafeLinkUrl(link.url)) return label;
          const { href, external } = rewriteLink(link.url, doc);
          const target = options?.linkHref ? options.linkHref(link.url, doc) : href;
          const title = link.title ? ` title="${escapeHtml(link.title)}"` : '';
          const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(target)}"${title}${attrs}>${label}</a>`;
        }
        case 'image': {
          const image = node as Image;
          if (!isSafeImageUrl(image.url)) return escapeHtml(image.alt ?? '');
          if (options?.blockRemoteImages && isRemoteUrl(image.url)) return escapeHtml(image.alt ?? '');
          const src = options?.imageSrc ? options.imageSrc(image.url, doc) : image.url;
          if (options?.imageSrc && src === '') return escapeHtml(image.alt ?? '');
          const title = image.title ? ` title="${escapeHtml(image.title)}"` : '';
          return `<img src="${escapeHtml(src)}" alt="${escapeHtml(image.alt ?? '')}"${title}${lazyImageAttr(options)} />`;
        }
        default:
          return 'children' in node && Array.isArray(node.children) ? renderInline(node.children as Nodes[], doc, options) : '';
      }
    })
    .join('');
}

function renderList(node: List, doc: ParsedDoc, options?: RenderOptions): string {
  const tag = node.ordered ? 'ol' : 'ul';
  const start = node.ordered && node.start && node.start !== 1 ? ` start="${node.start}"` : '';
  const items = node.children
    .map((item) => {
      const listItem = item as ListItem;
      const checked = listItem.checked;
      const check = checked === null || checked === undefined ? '' : `<input type="checkbox" disabled${checked ? ' checked' : ''} /> `;
      const body = listItem.children.map((child) => (child.type === 'paragraph' ? renderInline(child.children as Nodes[], doc, options) : renderBlock(child, doc, options))).join('');
      return `<li${checked === null || checked === undefined ? '' : ' class="task-item"'}>${check}${body}</li>`;
    })
    .join('');
  return `<${tag}${start}>${items}</${tag}>`;
}

function renderTable(node: Table, doc: ParsedDoc, options?: RenderOptions): string {
  const align = (_cell: TableCell, index: number): string => {
    const value = node.align?.[index];
    return value ? ` style="text-align: ${value}"` : '';
  };
  const rows = node.children as TableRow[];
  const head = rows[0];
  const body = rows.slice(1);
  const renderCell = (cell: TableCell, tag: string, index: number): string =>
    `<${tag}${align(cell, index)}>${renderInline(cell.children as Nodes[], doc, options)}</${tag}>`;
  const headHtml = head ? `<thead><tr>${head.children.map((cell, index) => renderCell(cell as TableCell, 'th', index)).join('')}</tr></thead>` : '';
  const bodyHtml = body.length > 0 ? `<tbody>${body.map((row) => `<tr>${row.children.map((cell, index) => renderCell(cell as TableCell, 'td', index)).join('')}</tr>`).join('')}</tbody>` : '';
  return `<div class="table-wrap"><table>${headHtml}${bodyHtml}</table></div>`;
}

const tabCounters = new WeakMap<ParsedDoc, { value: number }>();
function tabCounter(doc: ParsedDoc): { value: number } {
  let counter = tabCounters.get(doc);
  if (!counter) {
    counter = { value: 0 };
    tabCounters.set(doc, counter);
  }
  return counter;
}

function galleryItemText(node: Nodes): string {
  if (node.type === 'image') return '';
  if (node.type === 'link') {
    const children = node.children as Nodes[];
    if (children.length > 0 && children.every((child) => child.type === 'image')) return '';
    return children.map(galleryItemText).join('');
  }
  if (node.type === 'text' || node.type === 'inlineCode' || node.type === 'code') return node.value;
  if ('children' in node && Array.isArray(node.children)) return (node.children as Nodes[]).map(galleryItemText).join('');
  return '';
}

function galleryHtml(node: GalleryNode, doc: ParsedDoc, options?: RenderOptions): string {
  const items: ListItem[] = [];
  const collectItems = (children: Nodes[]): void => {
    for (const child of children) {
      if (child.type === 'listItem') items.push(child as ListItem);
      else if ('children' in child && Array.isArray(child.children)) collectItems(child.children as Nodes[]);
    }
  };
  collectItems(node.children);
  if (items.length === 0) return node.children.map((child) => renderBlock(child, doc, options)).join('');
  const cards = items.map((item) => {
    let image: Image | undefined;
    let enclosingHref: string | undefined;
    let firstHref: string | undefined;
    const visit = (child: Nodes, href?: string): void => {
      if (child.type === 'image') {
        if (!image) {
          image = child as Image;
          enclosingHref = href;
        }
        return;
      }
      if (child.type === 'link') {
        const link = child as Link;
        const children = link.children as Nodes[];
        if (children.length > 0 && children.every((grandchild) => grandchild.type === 'image')) {
          visit(children[0], link.url);
          return;
        }
        if (!firstHref) firstHref = link.url;
        for (const grandchild of children) visit(grandchild, href);
        return;
      }
      if ('children' in child && Array.isArray(child.children)) {
        for (const grandchild of child.children as Nodes[]) visit(grandchild, href);
      }
    };
    for (const child of item.children as Nodes[]) visit(child);
    const rawDescription = (item.children as Nodes[]).map(galleryItemText).join(' ').replace(/\s+/g, ' ').trim().replace(/^[\-–—:|•]+\s*/, '');
    const title = image?.alt?.trim() || rawDescription;
    const description = title === rawDescription ? '' : rawDescription;
    const alt = image?.alt?.trim() || 'Gallery image';
    let media = '';
    if (image && isSafeImageUrl(image.url) && !(options?.blockRemoteImages && isRemoteUrl(image.url))) {
      const src = options?.imageSrc ? options.imageSrc(image.url, doc) : image.url;
      if (src !== '') media = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${lazyImageAttr(options)} />`;
    }
    if (!media) media = `<span class="gallery-card-placeholder">${escapeHtml(alt)}</span>`;
    const hrefRaw = enclosingHref ?? firstHref;
    let href: string | undefined;
    let external = false;
    if (hrefRaw && isSafeLinkUrl(hrefRaw)) {
      const rewritten = rewriteLink(hrefRaw, doc);
      href = options?.linkHref ? options.linkHref(hrefRaw, doc) : rewritten.href;
      external = rewritten.external;
    }
    const body = `<div class="gallery-card-media">${media}</div><div class="gallery-card-body"><div class="gallery-card-title">${escapeHtml(title)}</div>${description ? `<p class="gallery-card-description">${escapeHtml(description)}</p>` : ''}</div>`;
    return href ? `<a class="gallery-card" href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${body}</a>` : `<div class="gallery-card">${body}</div>`;
  }).join('');
  return `<section class="gallery" aria-label="Gallery">${cards}</section>`;
}

function admonitionHtml(node: AdmonitionNode, doc: ParsedDoc, options?: RenderOptions): string {
  const title = node.title ?? ADMONITION_LABELS[node.kind];
  return `<aside class="admonition admonition-${node.kind}" role="note"><p class="admonition-title">${escapeHtml(title)}</p><div class="admonition-body">${node.children.map((child) => renderBlock(child, doc, options)).join('')}</div></aside>`;
}

function tabsHtml(node: TabsNode, doc: ParsedDoc, options?: RenderOptions): string {
  const group = `tabs-${doc.slug.replace(/[^\w-]+/g, '-')}-${tabCounter(doc).value++}`;
  const inputs = node.tabs
    .map((_, index) => `<input type="radio" class="tab-input" name="${escapeHtml(group)}" id="${escapeHtml(`${group}-${index}`)}"${index === 0 ? ' checked' : ''} />`)
    .join('');
  const labels = node.tabs
    .map((tab, index) => `<label class="tab-label${index === 0 ? ' is-active' : ''}" for="${escapeHtml(`${group}-${index}`)}">${escapeHtml(tab.title)}</label>`)
    .join('');
  const panels = node.tabs
    .map((tab, index) => `<div class="tab-panel${index === 0 ? ' is-active' : ''}" role="tabpanel" data-title="${escapeHtml(tab.title)}">${tab.children.map((child) => renderBlock(child, doc, options)).join('')}</div>`)
    .join('');
  return `<div class="tabs" data-tabs>${inputs}<div class="tab-list" role="tablist">${labels}</div><div class="tab-panels">${panels}</div></div>`;
}

const REPORT_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  'needs-review': 'Needs review',
  'needs-decision': 'Needs decision',
  approved: 'Approved',
  blocked: 'Blocked',
};

export function reportStatusLabel(state: string): string {
  return REPORT_STATUS_LABELS[state] ?? state.replace(/[-_]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function reportMetricsHtml(node: ReportBlockNode, doc: ParsedDoc, options?: RenderOptions): string {
  const table = node.children.find((child) => child.type === 'table') as Table | undefined;
  if (!table) {
    return `<section class="report-metrics">${node.children.map((child) => renderBlock(child, doc, options)).join('')}</section>`;
  }
  const rows = table.children as TableRow[];
  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    return `<section class="report-metrics">${renderBlock(table, doc, options)}</section>`;
  }
  const cards = dataRows
    .map((row) => {
      const cells = row.children as TableCell[];
      const cellHtml = (index: number): string => {
        const cell = cells[index];
        return cell ? renderInline(cell.children as Nodes[], doc, options) : '';
      };
      const label = cellHtml(0);
      const value = cellHtml(1);
      const change = cellHtml(2);
      return `<div class="report-metric"><div class="report-metric-label">${label}</div><div class="report-metric-value">${value}</div>${change ? `<div class="report-metric-change">${change}</div>` : ''}</div>`;
    })
    .join('');
  return `<section class="report-metrics"><div class="report-metrics-grid">${cards}</div></section>`;
}

function dataTableHtml(table: DataTable): string {
  const header = table.columns
    .map((column, index) => `<th${table.numeric[index] ? ' class="numeric"' : ''}>${escapeHtml(column)}</th>`)
    .join('');
  const rows = table.rows
    .map((row) => `<tr>${row.map((cell, index) => `<td${table.numeric[index] ? ' class="numeric"' : ''}>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="table-wrap report-datatable"><table data-sortable><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function reportDataTableHtml(node: ReportBlockNode, doc: ParsedDoc, options?: RenderOptions): string {
  const title = node.attrs.title ? `<div class="report-block-label">${escapeHtml(node.attrs.title)}</div>` : '';
  const src = node.attrs.src;
  if (src) {
    const result = loadDataTable(src, doc);
    if (result.error) return `<pre class="report-error">${escapeHtml(result.error)}</pre>`;
    return `<section class="report-datatable">${title}${dataTableHtml(result.table!)}</section>`;
  }
  const table = node.children.find((child) => child.type === 'table') as Table | undefined;
  if (table) return `<section class="report-datatable">${title}${dataTableHtml(dataTableFromMarkdownTable(table))}</section>`;
  return `<section class="report-datatable">${title}${node.children.map((child) => renderBlock(child, doc, options)).join('')}</section>`;
}

function reportChartHtml(node: ReportBlockNode, doc: ParsedDoc): string {
  const src = node.attrs.src;
  const tableNode = !src ? (node.children.find((child) => child.type === 'table') as Table | undefined) : undefined;
  if (!src && !tableNode) return '<pre class="report-error">Chart block requires a src attribute or a Markdown table.</pre>';
  let table: DataTable;
  if (src) {
    const loaded = loadDataTable(src, doc);
    if (loaded.error) return `<pre class="report-error">${escapeHtml(loaded.error)}</pre>`;
    table = loaded.table!;
  } else {
    table = dataTableFromMarkdownTable(tableNode!);
  }
  const chart = renderChartSvg(table, { type: node.attrs.type, x: node.attrs.x, y: node.attrs.y, width: chartSizeAttr(node.attrs.width), height: chartSizeAttr(node.attrs.height) });
  if (chart.error) return `<pre class="report-error">${escapeHtml(chart.error)}</pre>`;
  const title = node.attrs.title ? `<div class="report-block-label">${escapeHtml(node.attrs.title)}</div>` : '';
  return `<section class="report-chart">${title}<div class="report-chart-svg">${chart.svg}</div></section>`;
}

function reportFigureHtml(node: ReportBlockNode, doc: ParsedDoc, options?: RenderOptions): string {
  const entry = options?.xrefs?.byNode.get(node as unknown as Nodes);
  const caption = node.attrs.caption || node.attrs.title || '';
  let content: string;
  if (node.attrs.src) {
    const alt = node.attrs.alt || caption;
    if (options?.blockRemoteImages && isRemoteUrl(node.attrs.src)) content = `<p>${escapeHtml(alt)}</p>`;
    else {
      const src = options?.imageSrc ? options.imageSrc(node.attrs.src, doc) : node.attrs.src;
      content = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
    }
  } else {
    content = node.children.map((child) => renderBlock(child, doc, options)).join('');
  }
  const number = entry?.number;
  const label = number !== undefined ? `Figure ${number}${caption ? `: ${caption}` : ''}` : caption;
  const id = entry ? ` id="${escapeHtml(entry.anchorId)}"` : '';
  return `<figure class="report-figure"${id}>${content}${label ? `<figcaption>${escapeHtml(label)}</figcaption>` : ''}</figure>`;
}

function reportTableBlockHtml(node: ReportBlockNode, doc: ParsedDoc, options?: RenderOptions): string {
  const entry = options?.xrefs?.byNode.get(node as unknown as Nodes);
  const caption = node.attrs.caption || node.attrs.title || '';
  const body = node.children.map((child) => renderBlock(child, doc, options)).join('');
  const number = entry?.number;
  const label = number !== undefined ? `Table ${number}${caption ? `: ${caption}` : ''}` : caption;
  const id = entry ? ` id="${escapeHtml(entry.anchorId)}"` : '';
  if (!label && !body) return '';
  return `<figure class="report-table-figure"${id}>${label ? `<figcaption>${escapeHtml(label)}</figcaption>` : ''}${body}</figure>`;
}

function reportBlockHtml(node: ReportBlockNode, doc: ParsedDoc, options?: RenderOptions): string {
  if (node.kind === 'metrics') return reportMetricsHtml(node, doc, options);
  if (node.kind === 'datatable') return reportDataTableHtml(node, doc, options);
  if (node.kind === 'chart') return reportChartHtml(node, doc);
  if (node.kind === 'figure') return reportFigureHtml(node, doc, options);
  if (node.kind === 'table') return reportTableBlockHtml(node, doc, options);
  const body = node.children.map((child) => renderBlock(child, doc, options)).join('');
  if (node.kind === 'status') {
    const state = node.attrs.state || 'draft';
    const label = node.attrs.label || reportStatusLabel(state);
    return `<div class="report-status" data-state="${escapeHtml(state)}"><span class="report-status-dot"></span><div class="report-status-content"><div class="report-status-label">${escapeHtml(label)}</div>${body ? `<div class="report-status-body">${body}</div>` : ''}</div></div>`;
  }
  if (node.kind === 'summary') {
    return `<section class="report-summary"><div class="report-block-label">Summary</div>${body}</section>`;
  }
  if (node.kind === 'actions') {
    return `<section class="report-actions"><div class="report-block-label">Actions</div>${body}</section>`;
  }
  if (node.kind === 'details') {
    const title = node.attrs.title || 'Details';
    return `<details class="report-details"><summary>${escapeHtml(title)}</summary><div class="report-details-body">${body}</div></details>`;
  }
  if (node.kind === 'evidence') {
    const title = node.attrs.title || 'Evidence';
    return `<section class="report-evidence"><div class="report-block-label">${escapeHtml(title)}</div>${body}</section>`;
  }
  if (node.kind === 'risk' || node.kind === 'assumption' || node.kind === 'limitation') {
    const defaults = { risk: 'Risk', assumption: 'Assumption', limitation: 'Limitation' };
    const title = node.attrs.title || defaults[node.kind];
    return `<aside class="report-admonition report-${node.kind}"><div class="report-block-label">${escapeHtml(title)}</div>${body}</aside>`;
  }
  const owner = node.attrs.owner;
  return `<section class="report-decision"><div class="report-decision-label">Decision required${owner ? ` · ${escapeHtml(owner)}` : ''}</div>${body}</section>`;
}

function tocHtml(doc: ParsedDoc, options?: RenderOptions): string {
  const headings = doc.headings.filter((heading) => heading.depth >= 2 && heading.depth <= 3);
  if (headings.length === 0) return '';
  const showNumbers = options?.headingNumbers !== false;
  const items = headings
    .map((heading) => `<li class="markdown-toc-depth-${heading.depth}"><a href="#${escapeHtml((options?.headingIdPrefix ?? '') + heading.id)}">${escapeHtml(showNumbers ? headingLabel(heading) : heading.text)}${heading.badges.map(badgeHtml).join('')}</a></li>`)
    .join('');
  return `<nav class="markdown-toc" aria-label="Table of contents"><div class="markdown-toc-title">Contents</div><ul>${items}</ul></nav>`;
}

export function renderBlock(node: Nodes, doc: ParsedDoc, options?: RenderOptions): string {
  const reportBlock = asReportBlock(node);
  if (reportBlock) return reportBlockHtml(reportBlock, doc, options);
  const admonition = asAdmonition(node);
  if (admonition) return admonitionHtml(admonition, doc, options);
  const tabs = asTabs(node);
  if (tabs) return tabsHtml(tabs, doc, options);
  if (isToc(node)) return tocHtml(doc, options);
  const gallery = asGallery(node);
  if (gallery) return galleryHtml(gallery, doc, options);
  const pluginBlock = asPluginBlock(node);
  if (pluginBlock) {
    let childrenHtml: string | undefined;
    const renderPluginChildren = (): string => {
      if (childrenHtml === undefined) childrenHtml = pluginBlock.children.map((child) => renderBlock(child, doc, options)).join('');
      return childrenHtml;
    };
    const plugin = getBlockPlugin(pluginBlock.kind);
    if (!plugin) return `<div class="plugin-block plugin-${escapeHtml(pluginBlock.kind)}">${renderPluginChildren()}</div>`;
    try {
      return plugin.renderHtml({
        kind: pluginBlock.kind,
        attrs: pluginBlock.attrs,
        get childrenHtml() {
          return renderPluginChildren();
        },
        children: pluginBlock.children,
        plainText,
        doc,
        renderChildren: renderPluginChildren,
        escapeHtml,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `<pre class="report-error">Plugin "${escapeHtml(pluginBlock.kind)}" failed: ${escapeHtml(message)}</pre>`;
    }
  }
  switch (node.type) {
    case 'paragraph':
      return `<p>${renderInline((node as Paragraph).children as Nodes[], doc, options)}</p>`;
    case 'heading': {
      const heading = node as Heading;
      const id = doc.headingIds.get(heading) ?? '';
      const number = options?.headingNumbers === false ? undefined : doc.headingNumbers.get(heading);
      const prefix = number ? `${escapeHtml(number)} ` : '';
      return `<h${heading.depth}${id ? ` id="${escapeHtml((options?.headingIdPrefix ?? '') + id)}"` : ''}><span class="heading-text">${prefix}${renderInline(heading.children as Nodes[], doc, options)}</span></h${heading.depth}>`;
    }
    case 'code': {
      const code = node as Code;
      if ((code.lang ?? '').trim().toLowerCase() === 'mermaid') {
        return mermaidHtml(code, doc, docMermaidCounter(doc), options?.diagramMaxWidth, options?.playgroundHref?.(code));
      }
      return codeBlockHtml(code);
    }
    case 'math':
      return `<div class="math-block">${mathHtml((node as unknown as { value: string }).value, true)}</div>`;
    case 'blockquote':
      return `<blockquote>${(node as Blockquote).children.map((child) => renderBlock(child, doc, options)).join('')}</blockquote>`;
    case 'list':
      return renderList(node as List, doc, options);
    case 'table':
      return renderTable(node as Table, doc, options);
    case 'thematicBreak':
      return '<hr />';
    case 'html':
      return sanitizeHtml(node.value, doc, options);
    case 'image': {
      const image = node as Image;
      if (!isSafeImageUrl(image.url)) return `<p>${escapeHtml(image.alt ?? '')}</p>`;
      if (options?.blockRemoteImages && isRemoteUrl(image.url)) return `<p>${escapeHtml(image.alt ?? '')}</p>`;
      const src = options?.imageSrc ? options.imageSrc(image.url, doc) : image.url;
      if (options?.imageSrc && src === '') return `<p>${escapeHtml(image.alt ?? '')}</p>`;
      return `<p><img src="${escapeHtml(src)}" alt="${escapeHtml(image.alt ?? '')}"${image.title ? ` title="${escapeHtml(image.title)}"` : ''}${lazyImageAttr(options)} /></p>`;
    }
    default:
      return 'children' in node && Array.isArray(node.children)
        ? node.children.map((child) => renderBlock(child, doc, options)).join('')
        : '';
  }
}

const mermaidCounters = new WeakMap<ParsedDoc, { value: number }>();
function docMermaidCounter(doc: ParsedDoc): { value: number } {
  let counter = mermaidCounters.get(doc);
  if (!counter) {
    counter = { value: 0 };
    mermaidCounters.set(doc, counter);
  }
  return counter;
}

export function renderMarkdownHtml(doc: ParsedDoc, options?: RenderOptions): string {
  mermaidCounters.set(doc, { value: 0 });
  tabCounters.set(doc, { value: 0 });
  const footnotes = indexFootnotes(doc.mdast);
  const xrefs = indexXrefs(doc.mdast);
  addSourceXrefs(xrefs, options?.sources);
  const renderOptions: RenderOptions = { ...options, footnotes, xrefs };
  const children = doc.mdast.children as Nodes[];
  const parts: string[] = [];
  for (let index = 0; index < children.length;) {
    if (isFootnoteDefinition(children[index]) || children[index].type === 'definition') {
      index++;
      continue;
    }
    const first = paragraphFileCards(children[index]);
    if (first) {
      const files = [...first];
      index++;
      while (index < children.length) {
        const more = paragraphFileCards(children[index]);
        if (!more) break;
        files.push(...more);
        index++;
      }
      parts.push(`<div class="file-grid">${files.map((file) => fileCardHtml(file, doc, renderOptions)).join('')}</div>`);
      continue;
    }
    parts.push(renderBlock(children[index], doc, renderOptions));
    index++;
  }
  if (footnotes.entries.length > 0) {
    const prefix = options?.headingIdPrefix ?? '';
    const items = footnotes.entries
      .map((entry) => {
        const body = entry.node.children.map((child) => renderBlock(child, doc, renderOptions)).join('');
        return `<li id="${escapeHtml(prefix)}fn-${entry.number}">${body}<a class="footnote-backref" href="#${escapeHtml(prefix)}fnref-${entry.number}" aria-label="Back to reference">↩</a></li>`;
      })
      .join('');
    parts.push(`<section class="footnotes" aria-label="Footnotes"><hr /><ol>${items}</ol></section>`);
  }
  return parts.join('\n');
}

const THEME_ICONS = `
  <svg class="theme-icon theme-icon-system" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"></rect><line x1="8" x2="16" y1="21" y2="21"></line><line x1="12" x2="12" y1="17" y2="21"></line></svg>
  <svg class="theme-icon theme-icon-light" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>
  <svg class="theme-icon theme-icon-dark" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>
`;

export function themePresetDots(entries: ThemeEntry[], selectedId: string): string {
  const dots = entries
    .map((entry) => {
      const label = escapeHtml(entry.label);
      const selected = entry.id === selectedId;
      return `<button type="button" class="theme-dot" data-theme-option="${escapeHtml(entry.id)}" aria-pressed="${selected}" title="${label}" aria-label="Theme: ${label}"></button>`;
    })
    .join('');
  return `<div class="theme-dots" role="group" aria-label="Color theme preset">${dots}</div>`;
}

function themePicker(site: SiteModel): string {
  return themePresetDots(site.themes, site.defaultTheme);
}

export function themeToggleButton(): string {
  return `<button class="theme-toggle" type="button" data-theme-toggle title="Color theme: System" aria-label="Color theme: System">${THEME_ICONS}<span class="theme-label"><span class="theme-label-system">System</span><span class="theme-label-light">Light</span><span class="theme-label-dark">Dark</span></span></button>`;
}

function renderNav(site: SiteModel, doc: ParsedDoc): string {
  const linkTo = (target: ParsedDoc) => relativeHref(doc.outFile, target.outFile);
  const parts: string[] = [];
  if (site.home) {
    parts.push(`<a class="nav-home${doc.isHome ? ' is-current' : ''}" href="${escapeHtml(linkTo(site.home))}"${doc.isHome ? ' aria-current="page"' : ''}>${escapeHtml(site.home.title)}</a>`);
  }
  const playgroundLink = site.playground
    ? `<div class="nav-toc nav-playground"><a class="nav-toc-link" href="${escapeHtml(relativeHref(doc.outFile, 'playground.html'))}">Playground</a></div>`
    : '';
  let playgroundAdded = false;
  for (const section of navSections(site)) {
    if (section.title) parts.push(`<div class="nav-section-title">${escapeHtml(section.title)}</div>`);
    for (const item of section.items) {
      const active = item === doc;
      const href = active ? '#top' : linkTo(item);
      parts.push(`<a class="nav-link${active ? ' is-current' : ''}" href="${escapeHtml(href)}"${active ? ' aria-current="page"' : ''}>${escapeHtml(item.title)}</a>`);
      if (active) {
        const toc = item.headings.filter((heading) => heading.depth >= 2 && heading.depth <= 3);
        if (toc.length > 0) {
          parts.push(`<div class="nav-toc">${toc.map((heading) => `<a class="nav-toc-link nav-depth-${heading.depth}" href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}${heading.badges.map(badgeHtml).join('')}</a>`).join('')}</div>`);
        }
      }
    }
    if (!section.title && playgroundLink) {
      parts.push(playgroundLink);
      playgroundAdded = true;
    }
  }
  if (playgroundLink && !playgroundAdded) parts.push(playgroundLink);
  return parts.join('\n');
}

export function renderPageHtml(site: SiteModel, doc: ParsedDoc, options?: RenderOptions): string {
  const samples = site.playground ? mermaidSamples(site) : undefined;
  const bodyOptions: RenderOptions = { ...options, headingNumbers: false };
  if (samples) {
    bodyOptions.playgroundHref = (node) => {
      const index = samples.index.get(node);
      return index === undefined ? undefined : `${relativeHref(doc.outFile, 'playground.html')}?sample=${index}`;
    };
  }
  const body = renderMarkdownHtml(doc, bodyOptions);
  const cssHref = relativeHref(doc.outFile, 'assets/site.css');
  const themeHref = relativeHref(doc.outFile, 'assets/theme.css');
  const temmlHref = relativeHref(doc.outFile, 'assets/temml.css');
  const jsHref = relativeHref(doc.outFile, 'assets/site.js');
  const homeTarget = site.home ?? site.docs[0] ?? doc;
  const brandHref = relativeHref(doc.outFile, homeTarget.outFile);
  const { prev, next } = docByPrevNext(site, doc);
  const pager = [
    prev ? `<a class="pager-link prev" href="${escapeHtml(relativeHref(doc.outFile, prev.outFile))}"><span>Previous</span><strong>${escapeHtml(prev.title)}</strong></a>` : '<span></span>',
    next ? `<a class="pager-link next" href="${escapeHtml(relativeHref(doc.outFile, next.outFile))}"><span>Next</span><strong>${escapeHtml(next.title)}</strong></a>` : '',
  ].join('');
  const description = doc.description ? `<p class="doc-description">${escapeHtml(doc.description)}</p>` : '';
  const nav = renderNav(site, doc);
  const presetIds = site.themes.map((entry) => entry.id).join(',');
  return `<!doctype html>
<html lang="${escapeHtml(site.lang)}" data-theme-default="${escapeHtml(site.defaultTheme)}" data-theme-presets="${escapeHtml(presetIds)}" data-theme-preset="${escapeHtml(site.defaultTheme)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark light" />
<title>${escapeHtml(doc.title)} · ${escapeHtml(site.title)}</title>
${doc.description ? `<meta name="description" content="${escapeHtml(doc.description)}" />` : ''}
<link rel="stylesheet" href="${escapeHtml(temmlHref)}" />
<link rel="stylesheet" href="${escapeHtml(cssHref)}" />
<link rel="stylesheet" href="${escapeHtml(themeHref)}" />
<script>
(() => {
  let pref = 'system';
  try {
    const saved = localStorage.getItem('flowdoc:theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') pref = saved;
  } catch {}
  const light = pref === 'system' ? matchMedia('(prefers-color-scheme: light)').matches : pref === 'light';
  const root = document.documentElement;
  root.dataset.theme = light ? 'light' : 'dark';
  root.dataset.themePreference = pref;
  const presets = (root.dataset.themePresets || '').split(',').filter(Boolean);
  let preset = root.dataset.themeDefault || presets[0] || '';
  try {
    const savedPreset = localStorage.getItem('flowdoc:theme-preset');
    if (savedPreset && presets.includes(savedPreset)) preset = savedPreset;
  } catch {}
  root.dataset.themePreset = preset;
})();
</script>
</head>
<body>
<a class="skip-link" href="#top">Skip to content</a>
<div class="layout">
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-head">
      <a class="brand" href="${escapeHtml(brandHref)}">${escapeHtml(site.title)}</a>
      <button class="icon-button nav-close" type="button" data-nav-toggle aria-label="Close navigation">×</button>
    </div>
    <nav class="docs-nav" aria-label="Documentation">
${nav}
    </nav>
    <div class="sidebar-foot">${themePicker(site)}${themeToggleButton()}</div>
  </aside>
  <div class="nav-scrim" data-nav-toggle></div>
  <div class="main-column">
    <header class="topbar">
      <button class="icon-button" type="button" data-nav-toggle aria-label="Open navigation">☰</button>
      <a class="brand" href="${escapeHtml(brandHref)}">${escapeHtml(site.title)}</a>
      <span class="topbar-spacer"></span>
      ${themePicker(site)}${themeToggleButton()}
    </header>
    <main class="content" id="top">
      <article class="doc">
        <header class="doc-title">
          <h1><span class="heading-text">${escapeHtml(doc.title)}</span></h1>
          ${description}
        </header>
        <div class="markdown-doc">
${body}
        </div>
        <nav class="pager" aria-label="Pagination">${pager}</nav>
      </article>
    </main>
  </div>
</div>
<script src="${escapeHtml(jsHref)}" defer></script>
</body>
</html>
`;
}
