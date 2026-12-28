import type { Blockquote, Nodes, Paragraph, Root } from 'mdast';

export type AdmonitionKind = 'note' | 'tip' | 'important' | 'warning' | 'caution';

export interface AdmonitionNode {
  type: 'admonition';
  kind: AdmonitionKind;
  title?: string;
  children: Nodes[];
}

export interface TabPanel {
  title: string;
  children: Nodes[];
}

export interface TabsNode {
  type: 'tabs';
  tabs: TabPanel[];
}

export interface TocNode {
  type: 'toc';
}

export interface BadgeNode {
  type: 'badge';
  value: string;
}

export type CriticKind = 'delete' | 'insert' | 'highlight' | 'replace';

export interface CriticNode {
  type: 'critic';
  kind: CriticKind;
  value?: string;
  oldValue?: string;
  newValue?: string;
}

export interface ScriptNode {
  type: 'script';
  kind: 'sub' | 'sup';
  value: string;
}

export interface FileNode {
  type: 'file';
  name: string;
  href: string;
  size?: string;
}

export type ReportBlockKind = 'summary' | 'status' | 'metrics' | 'actions' | 'decision' | 'details' | 'evidence' | 'datatable' | 'chart' | 'risk' | 'assumption' | 'limitation' | 'figure' | 'table';

export interface ReportBlockNode {
  type: 'report-block';
  kind: ReportBlockKind;
  attrs: Record<string, string>;
  children: Nodes[];
}

export interface XrefNode {
  type: 'xref';
  kind: 'fig' | 'tab' | 'src';
  id: string;
}

export interface GalleryNode {
  type: 'gallery';
  attrs: Record<string, string>;
  children: Nodes[];
}

export interface PluginBlockNode {
  type: 'plugin-block';
  kind: string;
  attrs: Record<string, string>;
  children: Nodes[];
}

export interface PluginBlockContext {
  kind: string;
  attrs: Record<string, string>;
  childrenHtml: string;
  children: Nodes[];
  plainText: (node: Nodes) => string;
  doc: unknown;
  renderChildren?: () => string;
  escapeHtml: (value: string) => string;
}

export interface BlockPlugin {
  name: string;
  label?: string;
  renderHtml(context: PluginBlockContext): string;
}

const PLUGIN_BLOCKS = new Map<string, BlockPlugin>();
const RESERVED_PLUGIN_NAMES = new Set([
  'note', 'tip', 'important', 'warning', 'caution', 'tabs', 'summary', 'status', 'metrics', 'actions', 'decision',
  'details', 'evidence', 'datatable', 'chart', 'risk', 'assumption', 'limitation', 'figure', 'table', 'toc', 'gallery',
]);

export function registerBlockPlugin(plugin: BlockPlugin): void {
  const name = plugin.name?.trim().toLowerCase();
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) throw new Error('Plugin block name must start with a letter and contain only letters, digits, or hyphens.');
  if (RESERVED_PLUGIN_NAMES.has(name)) throw new Error(`Plugin block name "${name}" conflicts with a built-in block.`);
  if (typeof plugin.renderHtml !== 'function') throw new Error(`Plugin block "${name}" must define renderHtml(context).`);
  PLUGIN_BLOCKS.set(name, { ...plugin, name });
}

export function unregisterBlockPlugin(name: string): void {
  PLUGIN_BLOCKS.delete(name.trim().toLowerCase());
}

export function getBlockPlugin(name: string): BlockPlugin | undefined {
  return PLUGIN_BLOCKS.get(name.trim().toLowerCase());
}

export function isPluginBlockName(name: string): boolean {
  return PLUGIN_BLOCKS.has(name.trim().toLowerCase());
}

export const ADMONITION_KINDS: AdmonitionKind[] = ['note', 'tip', 'important', 'warning', 'caution'];

export const ADMONITION_LABELS: Record<AdmonitionKind, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
};

export function asAdmonition(node: Nodes): AdmonitionNode | undefined {
  return (node as { type: string }).type === 'admonition' ? (node as unknown as AdmonitionNode) : undefined;
}

export function asTabs(node: Nodes): TabsNode | undefined {
  return (node as { type: string }).type === 'tabs' ? (node as unknown as TabsNode) : undefined;
}

export function isToc(node: Nodes): node is Nodes & TocNode {
  return (node as { type: string }).type === 'toc';
}

export function asBadge(node: Nodes): BadgeNode | undefined {
  return (node as { type: string }).type === 'badge' ? (node as unknown as BadgeNode) : undefined;
}

export function asCritic(node: Nodes): CriticNode | undefined {
  return (node as { type: string }).type === 'critic' ? (node as unknown as CriticNode) : undefined;
}

export function asScript(node: Nodes): ScriptNode | undefined {
  return (node as { type: string }).type === 'script' ? (node as unknown as ScriptNode) : undefined;
}

export function asFile(node: Nodes): FileNode | undefined {
  return (node as { type: string }).type === 'file' ? (node as unknown as FileNode) : undefined;
}

export function asReportBlock(node: Nodes): ReportBlockNode | undefined {
  return (node as { type: string }).type === 'report-block' ? (node as unknown as ReportBlockNode) : undefined;
}

export function asXref(node: Nodes): XrefNode | undefined {
  return (node as { type: string }).type === 'xref' ? (node as unknown as XrefNode) : undefined;
}

export function asGallery(node: Nodes): GalleryNode | undefined {
  return (node as { type: string }).type === 'gallery' ? (node as unknown as GalleryNode) : undefined;
}

export function asPluginBlock(node: Nodes): PluginBlockNode | undefined {
  return (node as { type: string }).type === 'plugin-block' ? (node as unknown as PluginBlockNode) : undefined;
}

export function collectBadges(node: Nodes): string[] {
  const badge = asBadge(node);
  if (badge) return [badge.value];
  if (node.type === 'code' || node.type === 'inlineCode') return [];
  const result: string[] = [];
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children as Nodes[]) result.push(...collectBadges(child));
  }
  return result;
}

const FENCE_START = /^ {0,3}(`{3,}|~{3,})/;
const CONTAINER_OPEN = /^\s{0,3}:::\s*([a-zA-Z][\w-]*)(?:\s+(.*?))?\s*$/;
const BUILTIN_CONTAINERS = new Set([
  'note', 'tip', 'important', 'warning', 'caution', 'tabs', 'gallery', 'summary', 'status', 'metrics', 'actions', 'decision',
  'details', 'evidence', 'datatable', 'chart', 'risk', 'assumption', 'limitation', 'figure', 'table',
]);
const REPORT_BLOCKS = new Set(['summary', 'status', 'metrics', 'actions', 'decision', 'details', 'evidence', 'datatable', 'chart', 'risk', 'assumption', 'limitation', 'figure', 'table']);

function containerOpen(line: string): RegExpMatchArray | undefined {
  const match = line.match(CONTAINER_OPEN);
  if (!match) return undefined;
  const kind = match[1].toLowerCase();
  return BUILTIN_CONTAINERS.has(kind) || isPluginBlockName(kind) ? match : undefined;
}
const CONTAINER_CLOSE = /^\s{0,3}:::\s*$/;
const TAB_HEADING = /^\s*===\s+(.+?)\s*$/;

function fenceOpen(line: string): { char: string; length: number } | undefined {
  const match = line.match(FENCE_START);
  return match ? { char: match[1][0], length: match[1].length } : undefined;
}

function fenceClose(line: string, fence: { char: string; length: number }): boolean {
  const trimmed = line.trim();
  return trimmed.length >= fence.length && [...trimmed].every((char) => char === fence.char);
}

function cleanTitle(value: string | undefined): string | undefined {
  const title = value?.trim();
  if (!title) return undefined;
  return title.replace(/^(["'])(.*)\1$/, '$2').trim() || undefined;
}

function parseAttributes(value: string | undefined): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!value) return attrs;
  for (const match of value.matchAll(/([A-Za-z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

function splitTabs(lines: string[]): { title: string; lines: string[] }[] {
  const tabs: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | undefined;
  let preamble: string[] = [];
  let fence: { char: string; length: number } | undefined;
  for (const line of lines) {
    if (fence) {
      current?.lines.push(line);
      if (fenceClose(line, fence)) fence = undefined;
      continue;
    }
    const opened = fenceOpen(line);
    if (opened) {
      fence = opened;
      (current ? current.lines : preamble).push(line);
      continue;
    }
    const heading = line.match(TAB_HEADING);
    if (heading) {
      if (current) tabs.push(current);
      current = { title: cleanTitle(heading[1]) ?? `Tab ${tabs.length + 1}`, lines: [] };
      continue;
    }
    (current ? current.lines : preamble).push(line);
  }
  if (current) tabs.push(current);
  if (tabs.length === 0) return [{ title: 'Tab 1', lines: preamble }];
  if (preamble.some((line) => line.trim() !== '')) {
    tabs.unshift({ title: 'Tab 1', lines: preamble });
  }
  return tabs;
}

const FILE_SYNTAX = /:file\[([^\]\n]+)\]\(([^)\s]+)\)(?:\{([^}]*)\})?/g;
const INLINE_SYNTAX = /\{--([\s\S]*?)--\}|\{\+\+([\s\S]*?)\+\+\}|\{~~([\s\S]*?)~>([\s\S]*?)~~\}|\{==([\s\S]*?)==\}|(?<![~])~(?!~)([^\s~](?:[^~\n]*[^\s~])?)~(?!~)|(?<![\^\[])\^(?!\^)([^\s^](?:[^\^\n]*[^\s^])?)\^(?!\^)/g;

function protectPlainInline(segment: string, inline: Map<string, Nodes>, next: () => number): string {
  const withFiles = segment.replace(FILE_SYNTAX, (_match, name: string, href: string, attributes?: string) => {
    const id = next();
    const token = `\uE000${id}\uE001`;
    const sizeMatch = attributes?.match(/size\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/i);
    const size = (sizeMatch?.[1] ?? sizeMatch?.[2] ?? sizeMatch?.[3])?.trim() || undefined;
    const node: FileNode = { type: 'file', name: name.trim(), href: href.trim(), size };
    inline.set(token, node as unknown as Nodes);
    return token;
  });
  return withFiles.replace(INLINE_SYNTAX, (_match, deleted, added, oldValue, newValue, highlighted, subscript, superscript) => {
    const id = next();
    const token = `\uE000${id}\uE001`;
    let node: CriticNode | ScriptNode;
    if (deleted !== undefined) node = { type: 'critic', kind: 'delete', value: deleted };
    else if (added !== undefined) node = { type: 'critic', kind: 'insert', value: added };
    else if (oldValue !== undefined) node = { type: 'critic', kind: 'replace', oldValue, newValue };
    else if (highlighted !== undefined) node = { type: 'critic', kind: 'highlight', value: highlighted };
    else if (subscript !== undefined) node = { type: 'script', kind: 'sub', value: subscript };
    else node = { type: 'script', kind: 'sup', value: superscript ?? '' };
    inline.set(token, node as unknown as Nodes);
    return token;
  });
}

function protectInlineLine(line: string, inline: Map<string, Nodes>, next: () => number): string {
  let result = '';
  let index = 0;
  while (index < line.length) {
    const char = line[index];
    if (char === '`') {
      let run = '';
      while (line[index + run.length] === '`') run += '`';
      const close = line.indexOf(run, index + run.length);
      if (close === -1) {
        result += line.slice(index);
        break;
      }
      result += line.slice(index, close + run.length);
      index = close + run.length;
      continue;
    }
    if (char === '\\') {
      result += line.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (char === '$') {
      const marker = line.startsWith('$$', index) ? '$$' : '$';
      const close = line.indexOf(marker, index + marker.length);
      if (close === -1) {
        result += marker;
        index += marker.length;
        continue;
      }
      result += line.slice(index, close + marker.length);
      index = close + marker.length;
      continue;
    }
    let end = index;
    while (end < line.length && line[end] !== '`' && line[end] !== '$' && line[end] !== '\\') end++;
    if (end === index) {
      result += line[index];
      index++;
      continue;
    }
    result += protectPlainInline(line.slice(index, end), inline, next);
    index = end;
  }
  return result;
}

export function preprocessExtensions(
  source: string,
  parse: (source: string) => Root
): { source: string; blocks: Map<string, Nodes>; inline: Map<string, Nodes> } {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  const blocks = new Map<string, Nodes>();
  const inline = new Map<string, Nodes>();
  let sequence = 0;
  let inlineSequence = 0;
  const nextInline = () => inlineSequence++;
  let fence: { char: string; length: number } | undefined;
  let displayMath = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (fence) {
      out.push(line);
      if (fenceClose(line, fence)) fence = undefined;
      continue;
    }
    const opened = fenceOpen(line);
    if (opened) {
      fence = opened;
      out.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (displayMath) {
      out.push(line);
      if (trimmed.endsWith('$$')) displayMath = false;
      continue;
    }
    if (trimmed.startsWith('$$')) {
      out.push(line);
      if (!(trimmed.length > 2 && trimmed.endsWith('$$'))) displayMath = true;
      continue;
    }
    const open = containerOpen(line);
    if (!open) {
      out.push(protectInlineLine(line, inline, nextInline));
      continue;
    }
    const kind = open[1].toLowerCase() as AdmonitionKind | 'tabs' | ReportBlockKind | string;
    const title = cleanTitle(open[2]);
    const body: string[] = [];
    let depth = 1;
    let innerFence: { char: string; length: number } | undefined;
    let cursor = index + 1;
    for (; cursor < lines.length; cursor++) {
      const inner = lines[cursor];
      if (innerFence) {
        body.push(inner);
        if (fenceClose(inner, innerFence)) innerFence = undefined;
        continue;
      }
      const innerOpened = fenceOpen(inner);
      if (innerOpened) {
        innerFence = innerOpened;
        body.push(inner);
        continue;
      }
      if (CONTAINER_CLOSE.test(inner)) {
        depth--;
        if (depth === 0) break;
        body.push(inner);
        continue;
      }
      if (containerOpen(inner)) depth++;
      body.push(inner);
    }
    index = cursor;
    let node: Nodes;
    if (kind === 'tabs') {
      const panels = splitTabs(body).map((tab) => ({
        title: tab.title,
        children: parse(tab.lines.join('\n')).children as Nodes[],
      }));
      node = { type: 'tabs', tabs: panels } as unknown as Nodes;
    } else if (kind === 'gallery') {
      node = {
        type: 'gallery',
        attrs: parseAttributes(open[2]),
        children: parse(body.join('\n')).children as Nodes[],
      } as unknown as Nodes;
    } else if (isPluginBlockName(kind)) {
      const attrs = parseAttributes(open[2]);
      const title = cleanTitle(open[2]);
      if (title && !(open[2] ?? '').includes('=')) attrs.title = title;
      node = {
        type: 'plugin-block',
        kind,
        attrs,
        children: parse(body.join('\n')).children as Nodes[],
      } as unknown as Nodes;
    } else if (REPORT_BLOCKS.has(kind)) {
      const attrs = parseAttributes(open[2]);
      if (kind === 'status' && !attrs.state && title) attrs.state = title;
      if (kind === 'details' && !attrs.title && title) attrs.title = title;
      if (kind === 'evidence' && !attrs.title && title) attrs.title = title;
      if (kind === 'datatable' && !attrs.title && title && !title.includes('=')) attrs.title = title;
      node = {
        type: 'report-block',
        kind,
        attrs,
        children: parse(body.join('\n')).children as Nodes[],
      } as unknown as Nodes;
    } else {
      node = {
        type: 'admonition',
        kind,
        title,
        children: parse(body.join('\n')).children as Nodes[],
      } as unknown as Nodes;
    }
    const id = `ext-${sequence++}`;
    blocks.set(`<!--flowdoc-${id}-->`, node);
    out.push('', `<!--flowdoc-${id}-->`, '');
  }
  return { source: out.join('\n'), blocks, inline };
}

function paragraphText(node: Paragraph): string {
  return node.children
    .map((child) => {
      if (child.type === 'text' || child.type === 'inlineCode') return child.value;
      if (child.type === 'html') return '';
      if ('children' in child && Array.isArray(child.children)) return paragraphText({ type: 'paragraph', children: child.children } as Paragraph);
      return '';
    })
    .join('')
    .trim();
}

function alertFromBlockquote(node: Blockquote): AdmonitionNode | undefined {
  const first = node.children[0];
  if (!first || first.type !== 'paragraph') return undefined;
  const text = first.children[0];
  if (!text || text.type !== 'text') return undefined;
  const match = text.value.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+([^\n]*))?(?:\r?\n|$)/i);
  if (!match) return undefined;
  const kind = match[1].toLowerCase() as AdmonitionKind;
  const title = cleanTitle(match[2]);
  const remainder = text.value.slice(match[0].length);
  const children = [...node.children] as Nodes[];
  if (remainder !== '') {
    text.value = remainder;
  } else if (first.children.length === 1) {
    children.shift();
  } else {
    first.children.shift();
  }
  return { type: 'admonition', kind, title, children };
}

function transformChildren(children: Nodes[], blocks: Map<string, Nodes>): void {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child.type === 'html') {
      const block = blocks.get(child.value.trim());
      if (block) {
        children[index] = block;
        continue;
      }
    }
    if (child.type === 'paragraph' && /^(?:\[toc\]|\[\[toc\]\])$/i.test(paragraphText(child))) {
      children[index] = { type: 'toc' } as unknown as Nodes;
      continue;
    }
    if (child.type === 'blockquote') {
      const alert = alertFromBlockquote(child);
      if (alert) {
        transformChildren(alert.children, blocks);
        children[index] = alert as unknown as Nodes;
        continue;
      }
    }
    if ((child as { type: string }).type === 'admonition' || (child as { type: string }).type === 'tabs' || (child as { type: string }).type === 'gallery' || (child as { type: string }).type === 'toc' || (child as { type: string }).type === 'report-block' || (child as { type: string }).type === 'plugin-block') {
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) transformChildren(child.children as Nodes[], blocks);
  }
}

const BADGE_SYNTAX = /:badge\[([^\]\n]+)\]/g;

function transformBadges(children: Nodes[]): void {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (asBadge(child) || child.type === 'code' || child.type === 'inlineCode') continue;
    if (child.type === 'text') {
      const value = child.value;
      if (!value.includes(':badge[')) continue;
      const parts: Nodes[] = [];
      let last = 0;
      BADGE_SYNTAX.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = BADGE_SYNTAX.exec(value)) !== null) {
        if (match.index > last) parts.push({ type: 'text', value: value.slice(last, match.index) } as Nodes);
        parts.push({ type: 'badge', value: match[1].trim() } as unknown as Nodes);
        last = BADGE_SYNTAX.lastIndex;
      }
      if (parts.length === 0) continue;
      if (last < value.length) parts.push({ type: 'text', value: value.slice(last) } as Nodes);
      children.splice(index, 1, ...parts);
      index += parts.length - 1;
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) transformBadges(child.children as Nodes[]);
    const tabs = (child as { tabs?: { children?: Nodes[] }[] }).tabs;
    if (Array.isArray(tabs)) {
      for (const tab of tabs) if (tab.children) transformBadges(tab.children);
    }
  }
}

const INLINE_TOKEN = /\uE000\d+\uE001/g;

function transformInlineTokens(children: Nodes[], inline: Map<string, Nodes>): void {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child.type === 'code' || child.type === 'inlineCode') continue;
    if (child.type === 'text' && child.value.includes('\uE000')) {
      const parts: Nodes[] = [];
      let last = 0;
      INLINE_TOKEN.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = INLINE_TOKEN.exec(child.value)) !== null) {
        const node = inline.get(match[0]);
        if (!node) continue;
        if (match.index > last) parts.push({ type: 'text', value: child.value.slice(last, match.index) } as Nodes);
        parts.push(node);
        last = INLINE_TOKEN.lastIndex;
      }
      if (parts.length === 0) continue;
      if (last < child.value.length) parts.push({ type: 'text', value: child.value.slice(last) } as Nodes);
      children.splice(index, 1, ...parts);
      index += parts.length - 1;
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) transformInlineTokens(child.children as Nodes[], inline);
    const tabs = (child as { tabs?: { children?: Nodes[] }[] }).tabs;
    if (Array.isArray(tabs)) {
      for (const tab of tabs) if (tab.children) transformInlineTokens(tab.children, inline);
    }
  }
}

const XREF_SYNTAX = /\[@(fig|tab|table|src|source):([\w-]+)\]/g;

function transformXrefs(children: Nodes[]): void {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (asXref(child) || child.type === 'code' || child.type === 'inlineCode') continue;
    if (child.type === 'text') {
      const value = child.value;
      if (!value.includes('[@')) continue;
      const parts: Nodes[] = [];
      let last = 0;
      XREF_SYNTAX.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = XREF_SYNTAX.exec(value)) !== null) {
        if (match.index > last) parts.push({ type: 'text', value: value.slice(last, match.index) } as Nodes);
        const kind = match[1] === 'fig' ? 'fig' : match[1] === 'tab' || match[1] === 'table' ? 'tab' : 'src';
        parts.push({ type: 'xref', kind, id: match[2] } as unknown as Nodes);
        last = XREF_SYNTAX.lastIndex;
      }
      if (parts.length === 0) continue;
      if (last < value.length) parts.push({ type: 'text', value: value.slice(last) } as Nodes);
      children.splice(index, 1, ...parts);
      index += parts.length - 1;
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) transformXrefs(child.children as Nodes[]);
    const tabs = (child as { tabs?: { children?: Nodes[] }[] }).tabs;
    if (Array.isArray(tabs)) {
      for (const tab of tabs) if (tab.children) transformXrefs(tab.children);
    }
  }
}

function collectDefinitions(children: Nodes[], definitions: Map<string, { url: string; title?: string | null }>): void {
  for (const child of children) {
    if (child.type === 'definition') {
      const definition = child as { identifier?: string; url?: string; title?: string | null };
      if (definition.identifier && typeof definition.url === 'string' && !definitions.has(definition.identifier)) {
        definitions.set(definition.identifier, { url: definition.url, title: definition.title });
      }
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) collectDefinitions(child.children as Nodes[], definitions);
    const tabs = (child as { tabs?: { children?: Nodes[] }[] }).tabs;
    if (Array.isArray(tabs)) for (const tab of tabs) if (tab.children) collectDefinitions(tab.children, definitions);
  }
}

function transformReferences(children: Nodes[], definitions: Map<string, { url: string; title?: string | null }>): void {
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (child.type === 'imageReference') {
      const reference = child as { identifier?: string; alt?: string; position?: unknown };
      const definition = reference.identifier ? definitions.get(reference.identifier) : undefined;
      if (definition) {
        children[index] = {
          type: 'image',
          url: definition.url,
          title: definition.title ?? null,
          alt: reference.alt ?? '',
          ...(reference.position ? { position: reference.position } : {}),
        } as unknown as Nodes;
      }
      continue;
    }
    if (child.type === 'linkReference') {
      const reference = child as { identifier?: string; children?: Nodes[]; position?: unknown };
      const definition = reference.identifier ? definitions.get(reference.identifier) : undefined;
      if (definition) {
        const nodes = (reference.children ?? []) as Nodes[];
        transformReferences(nodes, definitions);
        children[index] = {
          type: 'link',
          url: definition.url,
          title: definition.title ?? null,
          children: nodes,
          ...(reference.position ? { position: reference.position } : {}),
        } as unknown as Nodes;
        continue;
      }
    }
    if ('children' in child && Array.isArray(child.children)) transformReferences(child.children as Nodes[], definitions);
    const tabs = (child as { tabs?: { children?: Nodes[] }[] }).tabs;
    if (Array.isArray(tabs)) for (const tab of tabs) if (tab.children) transformReferences(tab.children, definitions);
  }
}

export function transformExtensions(root: Root, blocks: Map<string, Nodes>, inline: Map<string, Nodes> = new Map()): void {
  transformChildren(root.children as Nodes[], blocks);
  const definitions = new Map<string, { url: string; title?: string | null }>();
  collectDefinitions(root.children as Nodes[], definitions);
  if (definitions.size > 0) transformReferences(root.children as Nodes[], definitions);
  transformBadges(root.children as Nodes[]);
  transformInlineTokens(root.children as Nodes[], inline);
  transformXrefs(root.children as Nodes[]);
}
