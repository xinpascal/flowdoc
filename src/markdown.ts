import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { Code, Heading, Image, Link, Nodes, Root } from 'mdast';
import type { HeadingInfo, ParsedDoc } from './types.js';

export interface Frontmatter {
  title?: unknown;
  description?: unknown;
  order?: unknown;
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
  return processor.parse(body) as Root;
}

export function plainText(node: Nodes): string {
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
}

export function collectHeadings(root: Root): { headings: HeadingInfo[]; headingIds: Map<Heading, string> } {
  const headings: HeadingInfo[] = [];
  const headingIds = new Map<Heading, string>();
  const used = new Map<string, number>();
  walk(root, (node) => {
    if (node.type !== 'heading') return;
    const text = plainText(node).trim();
    if (text === '') return;
    const base = slugify(text);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count + 1}`;
    headingIds.set(node, id);
    headings.push({ depth: node.depth, text, id, node });
  });
  return { headings, headingIds };
}

export function parseDocFile(
  sourcePath: string,
  raw: string,
  slug: string,
  outFile: string,
  isHome = false
): ParsedDoc {
  const { data, body } = splitFrontmatter(raw);
  const mdast = parseMarkdown(body);
  const { headings, headingIds } = collectHeadings(mdast);
  const firstHeading = headings.find((heading) => heading.depth === 1)?.text;
  const fallbackTitle = slug === 'index' ? 'Home' : slug.split('/').pop()!.replace(/[-_]+/g, ' ');
  const title = typeof data.title === 'string' && data.title.trim() !== '' ? data.title.trim() : firstHeading || fallbackTitle;
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  const order = typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 1000;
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
    isHome,
  };
}

export function readDoc(path: string, slug: string, outFile: string, isHome = false): ParsedDoc {
  return parseDocFile(path, readFileSync(path, 'utf8'), slug, outFile, isHome);
}

export type { Code, Image, Link, Nodes, Root };
