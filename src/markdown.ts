import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { Code, Heading, Image, Link, Nodes, Root } from 'mdast';
import { asCritic, asScript, collectBadges, preprocessExtensions, transformExtensions } from './extensions.js';
import type { HeadingInfo, ParsedDoc } from './types.js';

export interface Frontmatter {
  title?: unknown;
  description?: unknown;
  order?: unknown;
  unnumbered?: unknown;
}

export function splitFrontmatter(source: string): { data: Frontmatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (!match) return { data: {}, body: source };
  let data: Frontmatter = {};
  try {
    const parsed = parseYaml(match[1]);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed as Frontmatter;
  } catch {
    // Invalid front matter is treated as absent.
  }
  return { data, body: source.slice(match[0].length) };
}

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

export function parseMarkdown(body: string): Root {
  const { source, blocks, inline } = preprocessExtensions(body, parseMarkdown);
  const root = processor.parse(source) as Root;
  transformExtensions(root, blocks, inline);
  return root;
}

export function plainText(node: Nodes): string {
  if ((node as { type: string }).type === 'badge') return '';
  const script = asScript(node);
  if (script) return script.value;
  const critic = asCritic(node);
  if (critic) {
    if (critic.kind === 'delete') return '';
    if (critic.kind === 'replace') return critic.newValue ?? '';
    return critic.value ?? '';
  }
  switch (node.type) {
    case 'text':
    case 'inlineCode':
      return node.value;
    case 'code':
      return node.value;
    case 'image':
      return node.alt ?? '';
    case 'html':
      return '';
    default: {
      if ('children' in node && Array.isArray(node.children)) {
        return (node.children as Nodes[]).map(plainText).join('');
      }
      return '';
    }
  }
}

export function slugify(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

function walk(node: Nodes, visit: (node: Nodes) => void): void {
  visit(node);
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children as Nodes[]) walk(child, visit);
  }
  const tabs = (node as { tabs?: { children?: Nodes[] }[] }).tabs;
  if (Array.isArray(tabs)) {
    for (const tab of tabs) {
      for (const child of tab.children ?? []) walk(child, visit);
    }
  }
}

const NO_NUMBER_MARKER = /<!--\s*(?:no-number|unnumbered)\s*-->|\{#\s*no-number\s*\}/gi;
const HEADING_ID_ATTR = /\{#\s*([A-Za-z][\w:.-]*)\s*\}/g;

function stripHeadingExtensions(heading: Heading): { unnumbered: boolean; customId?: string } {
  let unnumbered = false;
  let customId: string | undefined;
  const children = heading.children as Nodes[];
  for (let index = children.length - 1; index >= 0; index--) {
    const child = children[index];
    if (child.type !== 'text' && child.type !== 'html') continue;
    let value = child.value.replace(NO_NUMBER_MARKER, () => {
      unnumbered = true;
      return '';
    });
    value = value.replace(HEADING_ID_ATTR, (_match, id: string) => {
      customId = id;
      return '';
    });
    if (value === child.value) continue;
    if (value.trim() === '') {
      children.splice(index, 1);
    } else {
      child.value = value;
    }
  }
  const last = children[children.length - 1];
  if (last?.type === 'text') last.value = last.value.replace(/\s+$/, '');
  return { unnumbered, customId };
}

export function headingLabel(heading: Pick<HeadingInfo, 'number' | 'text'>): string {
  return heading.number ? `${heading.number} ${heading.text}` : heading.text;
}

export function collectHeadings(root: Root): { headings: HeadingInfo[]; headingIds: Map<Heading, string> } {
  const headings: HeadingInfo[] = [];
  const headingIds = new Map<Heading, string>();
  const used = new Map<string, number>();
  walk(root, (node) => {
    if (node.type !== 'heading') return;
    const { unnumbered, customId } = stripHeadingExtensions(node);
    const text = plainText(node).trim();
    if (text === '') return;
    const base = customId ?? slugify(text);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count + 1}`;
    headingIds.set(node, id);
    headings.push({ depth: node.depth, text, id, node, unnumbered, badges: collectBadges(node) });
  });
  return { headings, headingIds };
}

export interface ParseDocOptions {
  shiftHeadingLevelBy?: number;
}

function applyHeadingShift(root: Root, shift: number): string | undefined {
  if (!Number.isInteger(shift) || shift === 0) return undefined;
  let titleOverride: string | undefined;
  const processNodes = (nodes: Nodes[], isRoot: boolean): void => {
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      if (node.type === 'heading') {
        const heading = node as Heading;
        const shifted = heading.depth + shift;
        if (isRoot && index === 0 && shift < 0 && heading.depth === -shift) {
          const text = plainText(heading).trim();
          if (text) titleOverride = text;
          nodes.splice(index, 1);
          index--;
          continue;
        }
        if (shifted < 1) {
          nodes[index] = { type: 'paragraph', children: heading.children } as Nodes;
          continue;
        }
        heading.depth = Math.min(6, shifted) as Heading['depth'];
        continue;
      }
      const tabs = (node as { tabs?: { children?: Nodes[] }[] }).tabs;
      if (Array.isArray(tabs)) {
        for (const tab of tabs) if (tab.children) processNodes(tab.children, false);
      }
      if ('children' in node && Array.isArray(node.children)) processNodes(node.children as Nodes[], false);
    }
  };
  processNodes(root.children as Nodes[], true);
  return titleOverride;
}

function sectionTitleFromKey(key: string): string {
  return key
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function docSectionKey(slug: string): string {
  const dir = slug.includes('/') ? slug.slice(0, slug.lastIndexOf('/')) : '';
  return dir.split('/')[0];
}

export function applyHeadingNumbers(docs: ParsedDoc[]): void {
  const hasSections = docs.some((doc) => docSectionKey(doc.slug) !== '');
  let topLevel = 0;
  const sectionNumbers = new Map<string, number>();
  const sectionDocCounters = new Map<string, number>();

  for (const doc of docs) {
    doc.headingNumbers.clear();
    doc.titleNumber = undefined;
    doc.sectionKey = undefined;
    doc.sectionTitle = undefined;
    doc.sectionNumber = undefined;

    if (!hasSections) {
      if (doc.unnumbered) continue;
      topLevel += 1;
      doc.titleNumber = String(topLevel);
      let unnumberedDepth: number | undefined;
      const counters = [0, 0, 0, 0, 0, 0, 0];
      for (const heading of doc.headings) {
        const depth = heading.depth;
        if (unnumberedDepth !== undefined && depth <= unnumberedDepth) unnumberedDepth = undefined;
        if (heading.unnumbered || unnumberedDepth !== undefined) {
          if (heading.unnumbered && unnumberedDepth === undefined) unnumberedDepth = depth;
          continue;
        }
        if (depth === 1) {
          topLevel += 1;
          heading.number = String(topLevel);
          counters.fill(0);
        } else {
          counters[depth] += 1;
          for (let deeper = depth + 1; deeper <= 6; deeper++) counters[deeper] = 0;
          const parts = [String(topLevel)];
          for (let level = 2; level <= depth; level++) parts.push(String(counters[level]));
          heading.number = parts.join('.');
        }
        doc.headingNumbers.set(heading.node, heading.number);
      }
      continue;
    }

    const key = docSectionKey(doc.slug);
    if (key !== '') {
      doc.sectionKey = key;
      doc.sectionTitle = sectionTitleFromKey(key);
    }
    if (doc.unnumbered) continue;

    let base: string;
    if (key === '') {
      topLevel += 1;
      doc.titleNumber = String(topLevel);
      base = doc.titleNumber;
    } else {
      let number = sectionNumbers.get(key);
      if (number === undefined) {
        topLevel += 1;
        number = topLevel;
        sectionNumbers.set(key, number);
        sectionDocCounters.set(key, 0);
      }
      const count = (sectionDocCounters.get(key) ?? 0) + 1;
      sectionDocCounters.set(key, count);
      doc.sectionNumber = String(number);
      doc.titleNumber = `${number}.${count}`;
      base = doc.titleNumber;
    }

    const counters = [0, 0, 0, 0, 0, 0, 0];
    let unnumberedDepth: number | undefined;
    for (const heading of doc.headings) {
      const depth = heading.depth;
      if (unnumberedDepth !== undefined && depth <= unnumberedDepth) unnumberedDepth = undefined;
      if (heading.unnumbered || unnumberedDepth !== undefined) {
        if (heading.unnumbered && unnumberedDepth === undefined) unnumberedDepth = depth;
        continue;
      }
      if (depth === 1 && key === '') {
        topLevel += 1;
        heading.number = String(topLevel);
        counters.fill(0);
      } else {
        const level = key === '' ? depth : Math.max(depth, 2);
        counters[level] += 1;
        for (let deeper = level + 1; deeper <= 6; deeper++) counters[deeper] = 0;
        const parts = [base];
        for (let index = 2; index <= level; index++) parts.push(String(counters[index]));
        heading.number = parts.join('.');
      }
      doc.headingNumbers.set(heading.node, heading.number);
    }
  }

  if (!hasSections) return;
  for (const doc of docs) {
    if (!doc.sectionKey) continue;
    const number = sectionNumbers.get(doc.sectionKey);
    if (number !== undefined) doc.sectionNumber = String(number);
  }
}

export function parseDocFile(
  sourcePath: string,
  raw: string,
  slug: string,
  outFile: string,
  isHome = false,
  options: ParseDocOptions = {}
): ParsedDoc {
  const { data, body } = splitFrontmatter(raw);
  const mdast = parseMarkdown(body);
  const headingTitle = applyHeadingShift(mdast, options.shiftHeadingLevelBy ?? 0);
  const { headings, headingIds } = collectHeadings(mdast);
  const firstHeading = headings.find((heading) => heading.depth === 1)?.text;
  const fallbackTitle = slug === 'index' ? 'Home' : slug.split('/').pop()!.replace(/[-_]+/g, ' ');
  const title = headingTitle || (typeof data.title === 'string' && data.title.trim() !== '' ? data.title.trim() : firstHeading || fallbackTitle);
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  const order = typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 1000;
  const unnumbered = data.unnumbered === true;
  return {
    slug,
    sourcePath,
    outFile,
    title,
    description,
    order,
    mdast,
    headings,
    headingIds,
    headingNumbers: new Map(),
    unnumbered,
    headingTitle,
    isHome,
  };
}

export function readDoc(path: string, slug: string, outFile: string, isHome = false, options: ParseDocOptions = {}): ParsedDoc {
  return parseDocFile(path, readFileSync(path, 'utf8'), slug, outFile, isHome, options);
}

export type { Code, Image, Link, Nodes, Root };
