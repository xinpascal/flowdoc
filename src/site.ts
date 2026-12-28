import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { applyHeadingNumbers, parseDocFile } from './markdown.js';
import { resolveSiteThemes } from './themes.js';
import type { ParsedDoc, SiteModel } from './types.js';

export interface NavItem {
  doc: ParsedDoc;
}

export interface NavSection {
  title: string;
  items: ParsedDoc[];
}

function walkMarkdown(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkMarkdown(full, out);
    else if (entry.isFile() && /\.md$/i.test(entry.name)) out.push(full);
  }
}

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

function slugFor(docsDir: string, file: string): { slug: string; outFile: string } {
  let rel = toPosix(relative(docsDir, file)).replace(/\.md$/i, '');
  if (rel.endsWith('/index')) rel = rel.slice(0, -'/index'.length);
  if (rel === 'index') return { slug: 'index', outFile: 'index.html' };
  return { slug: rel, outFile: `${rel}.html` };
}

function readSiteConfig(input: string): { title?: string; theme?: unknown; headingNumbers?: unknown; playground?: unknown; allowRawHtml?: unknown; offline?: unknown; lang?: unknown; shiftHeadingLevelBy?: unknown; sectionOrder?: unknown } {
  const path = join(input, 'docs.config.json');
  if (!existsSync(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return parsed !== null && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function formatDirName(name: string): string {
  return name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function loadSite(input: string, title?: string, themeOverride?: string, headingNumbers?: boolean, playground?: boolean, allowRawHtml?: boolean, offline?: boolean, lang?: string, shiftHeadingLevelBy?: number): SiteModel {
  const docsDir = existsSync(join(input, 'docs')) && statSync(join(input, 'docs')).isDirectory() ? join(input, 'docs') : input;
  const config = readSiteConfig(input);
  const catalog = resolveSiteThemes(config.theme, themeOverride, input, process.cwd());
  const selectedTheme = catalog.entries.find((entry) => entry.id === catalog.defaultId)!;
  const homePath = existsSync(join(input, 'pages', 'index.md'))
    ? join(input, 'pages', 'index.md')
    : existsSync(join(docsDir, 'index.md'))
      ? join(docsDir, 'index.md')
      : undefined;
  const configuredShift = typeof config.shiftHeadingLevelBy === 'number' && Number.isInteger(config.shiftHeadingLevelBy) ? config.shiftHeadingLevelBy : 0;
  const shift = shiftHeadingLevelBy !== undefined && Number.isInteger(shiftHeadingLevelBy) ? shiftHeadingLevelBy : configuredShift;
  const parseOptions = { shiftHeadingLevelBy: shift };
  const home = homePath ? parseDocFile(homePath, readFileSync(homePath, 'utf8'), 'index', 'index.html', true, parseOptions) : undefined;

  const files: string[] = [];
  walkMarkdown(docsDir, files);
  const docs: ParsedDoc[] = [];
  for (const file of files) {
    if (homePath && file === homePath) continue;
    const { slug, outFile } = slugFor(docsDir, file);
    if (slug === 'index' && home) continue;
    docs.push(parseDocFile(file, readFileSync(file, 'utf8'), slug, outFile, false, parseOptions));
  }
  const sectionOrder = Array.isArray(config.sectionOrder)
    ? config.sectionOrder.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
    : [];
  const sectionRank = new Map(sectionOrder.map((name, index) => [name, index]));
  const sectionKey = (slug: string): string => {
    const dir = dirname(slug);
    return dir === '.' ? '' : dir.split('/')[0];
  };
  docs.sort((a, b) => {
    const ar = sectionRank.get(sectionKey(a.slug)) ?? sectionOrder.length;
    const br = sectionRank.get(sectionKey(b.slug)) ?? sectionOrder.length;
    if (ar !== br) return ar - br;
    const ad = dirname(a.slug) === '.' ? '' : dirname(a.slug);
    const bd = dirname(b.slug) === '.' ? '' : dirname(b.slug);
    if (ad !== bd) return ad.localeCompare(bd);
    if (a.order !== b.order) return a.order - b.order;
    return a.slug.localeCompare(b.slug);
  });

  const assetRoot = resolve(input);
  for (const doc of docs) doc.assetRoot = assetRoot;
  if (home) home.assetRoot = assetRoot;
  const allDocs = home ? [home, ...docs] : docs;
  const numbering = headingNumbers === true || config.headingNumbers === true;
  if (numbering) applyHeadingNumbers(allDocs);

  return {
    title: title?.trim() || config.title?.trim() || formatDirName(basename(input)),
    inputDir: input,
    theme: selectedTheme.theme,
    themes: catalog.entries,
    defaultTheme: catalog.defaultId,
    headingNumbers: numbering,
    playground: playground === true || config.playground === true,
    allowRawHtml: allowRawHtml === true || config.allowRawHtml === true,
    offline: offline === true || config.offline === true,
    lang: lang?.trim() || (typeof config.lang === 'string' && config.lang.trim()) || 'en',
    shiftHeadingLevelBy: shift,
    sectionOrder,
    docs: allDocs,
    home,
  };
}

export function navSections(site: SiteModel): NavSection[] {
  const sections = new Map<string, ParsedDoc[]>();
  for (const doc of site.docs) {
    if (doc.isHome) continue;
    const dir = dirname(doc.slug);
    const key = dir === '.' ? '' : dir.split('/')[0];
    const list = sections.get(key) ?? [];
    list.push(doc);
    sections.set(key, list);
  }
  const order = new Map(site.sectionOrder.map((name, index) => [name, index]));
  const rank = (key: string): number => order.get(key) ?? site.sectionOrder.length;
  return [...sections.entries()]
    .sort(([a], [b]) => {
      const difference = rank(a) - rank(b);
      return difference !== 0 ? difference : a.localeCompare(b);
    })
    .map(([key, items]) => ({ title: key === '' ? '' : formatDirName(key), items }));
}

export function relativeHref(fromOutFile: string, toOutFile: string): string {
  const fromDir = dirname(fromOutFile);
  const rel = toPosix(relative(fromDir === '.' ? '' : fromDir, toOutFile));
  return rel.startsWith('.') ? rel : `./${rel}`;
}

export function docByPrevNext(site: SiteModel, doc: ParsedDoc): { prev?: ParsedDoc; next?: ParsedDoc } {
  const index = site.docs.indexOf(doc);
  return { prev: index > 0 ? site.docs[index - 1] : undefined, next: index >= 0 && index < site.docs.length - 1 ? site.docs[index + 1] : undefined };
}

export function docsRoot(input: string): { docsDir: string; homeDir?: string } {
  const docsDir = existsSync(join(input, 'docs')) && statSync(join(input, 'docs')).isDirectory() ? join(input, 'docs') : input;
  const homeDir = existsSync(join(input, 'pages')) && statSync(join(input, 'pages')).isDirectory() ? join(input, 'pages') : undefined;
  return { docsDir, homeDir };
}
