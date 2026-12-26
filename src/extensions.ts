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

const FENCE_START = /^ {0,3}(`{3,}|~{3,})/;
const CONTAINER_OPEN = /^\s{0,3}:::\s*(note|tip|important|warning|caution|tabs)(?:\s+(.*?))?\s*$/i;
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

export function preprocessExtensions(
  source: string,
  parse: (source: string) => Root
): { source: string; blocks: Map<string, Nodes> } {
  const lines = source.split(/\r?\n/);
  const out: string[] = [];
  const blocks = new Map<string, Nodes>();
  let sequence = 0;
  let fence: { char: string; length: number } | undefined;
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
    const open = line.match(CONTAINER_OPEN);
    if (!open) {
      out.push(line);
      continue;
    }
    const kind = open[1].toLowerCase() as AdmonitionKind | 'tabs';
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
      if (CONTAINER_OPEN.test(inner)) depth++;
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
    } else {
      node = {
        type: 'admonition',
        kind,
        title,
        children: parse(body.join('\n')).children as Nodes[],
      } as unknown as Nodes;
    }
    const id = `ext-${sequence++}`;
    blocks.set(`<!--docs-cli-${id}-->`, node);
    out.push('', `<!--docs-cli-${id}-->`, '');
  }
  return { source: out.join('\n'), blocks };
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
    if ((child as { type: string }).type === 'admonition' || (child as { type: string }).type === 'tabs' || (child as { type: string }).type === 'toc') {
      continue;
    }
    if ('children' in child && Array.isArray(child.children)) transformChildren(child.children as Nodes[], blocks);
  }
}

export function transformExtensions(root: Root, blocks: Map<string, Nodes>): void {
  transformChildren(root.children as Nodes[], blocks);
}
