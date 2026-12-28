import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, posix, relative, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { Nodes, Table } from 'mdast';
import { localAssetPath } from './assets.js';
import { chartSizeAttr, renderChartSvg } from './chart.js';
import { dataTableFromMarkdownTable, loadDataTable } from './dataTable.js';
import { asReportBlock, asXref } from './extensions.js';
import { indexFootnotes, isFootnoteDefinition, isFootnoteReference } from './footnotes.js';
import { mathHtml } from './math.js';
import { parseDocFile } from './markdown.js';
import { renderMermaid } from './mermaid.js';
import { REPORT_CONFIDENCE, REPORT_STATUSES } from './reportMeta.js';
import { inspectRawHtml, isRemoteUrl } from './sanitize.js';
import { loadSite } from './site.js';
import type { ParsedDoc } from './types.js';
import { indexXrefs } from './xrefs.js';

export type DiagnosticSeverity = 'error' | 'warning';

export interface Diagnostic {
  severity: DiagnosticSeverity;
  code: string;
  file: string;
  line?: number;
  column?: number;
  message: string;
  hint?: string;
}

export interface CheckResult {
  ok: boolean;
  diagnostics: Diagnostic[];
}

interface Positioned {
  position?: { start?: { line?: number; column?: number } };
}

function location(node: Nodes): { line?: number; column?: number } {
  const start = (node as unknown as Positioned).position?.start;
  return start ? { line: start.line, column: start.column } : {};
}

function walk(node: Nodes, visit: (node: Nodes) => void): void {
  visit(node);
  if (isFootnoteDefinition(node)) return;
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

function isExternalUrl(url: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
}

function isSafeScheme(url: string): boolean {
  return /^(?:https?:|mailto:|tel:)/i.test(url);
}

function isSafeImageScheme(url: string): boolean {
  return /^(?:https?:|data:image\/)/i.test(url);
}

function checkFrontmatter(raw: string, file: string, diagnostics: Diagnostic[]): Record<string, unknown> | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) return undefined;
  try {
    const parsed = parseYaml(match[1]);
    const data = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
    if (data.status !== undefined && (typeof data.status !== 'string' || !(REPORT_STATUSES as readonly string[]).includes(data.status))) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_REPORT_METADATA',
        file,
        line: 1,
        message: `Invalid report status "${String(data.status)}".`,
        hint: `Use one of: ${REPORT_STATUSES.join(', ')}.`,
      });
    }
    if (data.confidence !== undefined && (typeof data.confidence !== 'string' || !(REPORT_CONFIDENCE as readonly string[]).includes(data.confidence))) {
      diagnostics.push({
        severity: 'warning',
        code: 'INVALID_REPORT_METADATA',
        file,
        line: 1,
        message: `Invalid confidence value "${String(data.confidence)}".`,
        hint: `Use one of: ${REPORT_CONFIDENCE.join(', ')}.`,
      });
    }
    if (data.generatedAt !== undefined && (typeof data.generatedAt !== 'string' || Number.isNaN(Date.parse(data.generatedAt)))) {
      diagnostics.push({
        severity: 'warning',
        code: 'INVALID_REPORT_METADATA',
        file,
        line: 1,
        message: 'Invalid generatedAt timestamp.',
        hint: 'Use an ISO 8601 timestamp such as 2026-12-27T10:00:00+08:00.',
      });
    }
    if (data.review !== undefined && typeof data.review !== 'boolean') {
      diagnostics.push({
        severity: 'warning',
        code: 'INVALID_REPORT_METADATA',
        file,
        line: 1,
        message: 'Report review flag must be true or false.',
        hint: 'Set review: true in front matter to include the review and approval form.',
      });
    }
    for (const field of ['organization', 'logo', 'footer'] as const) {
      if (data[field] !== undefined && typeof data[field] !== 'string') {
        diagnostics.push({
          severity: 'warning',
          code: 'INVALID_REPORT_METADATA',
          file,
          line: 1,
          message: `Report ${field} must be a string.`,
          hint: `Set ${field} to a text value in front matter.`,
        });
      }
    }
    if (data.sources !== undefined && !Array.isArray(data.sources)) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_REPORT_METADATA',
        file,
        line: 1,
        message: 'Report sources must be a list.',
        hint: 'Use a YAML list of source entries.',
      });
    }
    if (Array.isArray(data.sources)) {
      const seenIds = new Set<string>();
      data.sources.forEach((item, index) => {
        if (typeof item === 'string') return;
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          diagnostics.push({
            severity: 'warning',
            code: 'INVALID_REPORT_METADATA',
            file,
            line: 1,
            message: `Source entry #${index + 1} must be a string or object.`,
            hint: 'Use a title/id/href object or a URL string.',
          });
          return;
        }
        const record = item as Record<string, unknown>;
        if (typeof record.href === 'string' && isExternalUrl(record.href) && !isSafeScheme(record.href)) {
          diagnostics.push({
            severity: 'error',
            code: 'UNSAFE_URL',
            file,
            line: 1,
            message: `Unsafe source URL "${record.href}".`,
            hint: 'Use an http(s), mailto, tel, relative, or anchor URL.',
          });
        }
        if (typeof record.id === 'string' && record.id.trim()) {
          const id = record.id.trim();
          if (seenIds.has(id)) {
            diagnostics.push({
              severity: 'warning',
              code: 'INVALID_REPORT_METADATA',
              file,
              line: 1,
              message: `Duplicate source id "${id}".`,
              hint: 'Give each cited source a unique id.',
            });
          }
          seenIds.add(id);
        }
      });
    }
    return data;
  } catch (error) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_FRONTMATTER',
      file,
      line: 1,
      message: `Invalid YAML front matter: ${error instanceof Error ? error.message : String(error)}`,
      hint: 'Fix the YAML syntax at the top of the document.',
    });
    return undefined;
  }
}

function checkContainers(raw: string, file: string, diagnostics: Diagnostic[]): void {
  const lines = raw.split(/\r?\n/);
  let fence: { char: string; length: number } | undefined;
  const stack: { kind: string; line: number }[] = [];
  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (fence) {
      const current = fence;
      const trimmed = line.trim();
      if (trimmed.length >= current.length && [...trimmed].every((char) => char === current.char)) fence = undefined;
      return;
    }
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      fence = { char: fenceMatch[1][0], length: fenceMatch[1].length };
      return;
    }
    if (/^\s{0,3}:::\s*$/.test(line)) {
      const open = stack.pop();
      if (!open) {
        diagnostics.push({
          severity: 'error',
          code: 'UNCLOSED_CONTAINER',
          file,
          line: lineNumber,
          message: 'Unexpected container closing marker ":::" without an opening block.',
          hint: 'Remove the extra closing marker or add the matching ::: block.',
        });
      }
      return;
    }
    const open = line.match(/^\s{0,3}:::\s*([a-zA-Z][\w-]*)/);
    if (open) stack.push({ kind: open[1], line: lineNumber });
  });
  for (const open of stack) {
    diagnostics.push({
      severity: 'error',
      code: 'UNCLOSED_CONTAINER',
      file,
      line: open.line,
      message: `Container block ":::${open.kind}" is not closed.`,
      hint: 'Add a closing ":::" line at the end of the block.',
    });
  }
}

export function checkInput(input: string, options: { allowRawHtml?: boolean; assetRoot?: string; strict?: boolean; shiftHeadingLevelBy?: number } = {}): CheckResult {
  const inputPath = resolve(input);
  const isFile = existsSync(inputPath) && statSync(inputPath).isFile();
  const docs: ParsedDoc[] = [];
  if (isFile) {
    const raw = readFileSync(inputPath, 'utf8');
    docs.push(parseDocFile(inputPath, raw, basename(inputPath).replace(/\.md$/i, ''), basename(inputPath).replace(/\.md$/i, '.html'), false, { shiftHeadingLevelBy: options.shiftHeadingLevelBy }));
  } else {
    const site = loadSite(inputPath, undefined, undefined, undefined, undefined, undefined, undefined, undefined, options.shiftHeadingLevelBy);
    docs.push(...site.docs);
  }
  if (options.assetRoot) {
    const root = resolve(options.assetRoot);
    for (const doc of docs) doc.assetRoot = root;
  } else if (isFile) {
    for (const doc of docs) doc.assetRoot = dirname(resolve(inputPath));
  }

  const diagnostics: Diagnostic[] = [];
  const docCache = new Map<string, ParsedDoc>();
  const byOutFile = new Map<string, ParsedDoc>();
  for (const doc of docs) {
    docCache.set(resolve(doc.sourcePath), doc);
    byOutFile.set(doc.outFile.replace(/\\/g, '/'), doc);
  }

  const loadDoc = (path: string): ParsedDoc | undefined => {
    const target = resolve(path);
    const cached = docCache.get(target);
    if (cached) return cached;
    if (!existsSync(target) || !statSync(target).isFile()) return undefined;
    try {
      const raw = readFileSync(target, 'utf8');
      const name = basename(target).replace(/\.md$/i, '');
      const parsed = parseDocFile(target, raw, name, `${name}.html`, false, { shiftHeadingLevelBy: options.shiftHeadingLevelBy });
      docCache.set(target, parsed);
      return parsed;
    } catch {
      return undefined;
    }
  };

  const displayFile = (doc: ParsedDoc): string => {
    if (isFile) return relative(process.cwd(), inputPath) || basename(inputPath);
    return relative(inputPath, doc.sourcePath) || basename(doc.sourcePath);
  };

  for (const doc of docs) {
    const file = displayFile(doc);
    let raw = '';
    try {
      raw = readFileSync(doc.sourcePath, 'utf8');
    } catch {
      // Missing source is reported by the loader; keep checking AST if available.
    }
    const frontmatterData = checkFrontmatter(raw, file, diagnostics);
    const sourceIds = new Set<string>();
    if (Array.isArray(frontmatterData?.sources)) {
      for (const item of frontmatterData.sources) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const id = (item as { id?: unknown }).id;
          if (typeof id === 'string' && id.trim()) sourceIds.add(id.trim());
        }
      }
    }
    const logoValue = typeof frontmatterData?.logo === 'string' ? frontmatterData.logo.trim() : '';
    if (logoValue) {
      if (isExternalUrl(logoValue)) {
        if (!isSafeImageScheme(logoValue)) {
          diagnostics.push({ severity: 'error', code: 'UNSAFE_URL', file, line: 1, message: `Unsafe logo URL "${logoValue}".` });
        } else if (isRemoteUrl(logoValue)) {
          diagnostics.push({
            severity: 'warning',
            code: 'REMOTE_IMAGE',
            file,
            line: 1,
            message: `Remote logo is not embedded: ${logoValue}`,
            hint: 'Use a local logo path so it can be inlined in single-file reports.',
          });
        }
      } else if (!localAssetPath(logoValue, doc)) {
        diagnostics.push({
          severity: 'error',
          code: 'MISSING_IMAGE',
          file,
          line: 1,
          message: `Logo not found: ${logoValue}`,
          hint: 'Check the logo path and keep it inside the asset root (use --asset-root to widen).',
        });
      }
    }
    checkContainers(raw, file, diagnostics);
    const frontmatterMatch = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(raw);
    const lineOffset = frontmatterMatch ? frontmatterMatch[0].split('\n').length - 1 : 0;
    const at = (node: Nodes): { line?: number; column?: number } => {
      const loc = location(node);
      return loc.line === undefined ? loc : { ...loc, line: loc.line + lineOffset };
    };

    const footnotes = indexFootnotes(doc.mdast);
    const definedFootnotes = new Set(footnotes.entries.map((entry) => entry.identifier));
    const xrefs = indexXrefs(doc.mdast);
    const xrefIds = new Map<string, number>();
    for (const entry of xrefs.entries) {
      const key = `${entry.kind}:${entry.id}`;
      xrefIds.set(key, (xrefIds.get(key) ?? 0) + 1);
      if (xrefIds.get(key) === 2 && entry.node && asReportBlock(entry.node)?.attrs.id?.trim()) {
        diagnostics.push({
          severity: 'warning',
          code: 'DUPLICATE_XREF',
          file,
          ...at(entry.node),
          message: `Duplicate ${entry.kind === 'fig' ? 'figure' : 'table'} id "${entry.id}".`,
          hint: 'Give each captioned figure or table a unique id so cross-references resolve predictably.',
        });
      }
    }

    walk(doc.mdast as unknown as Nodes, (node) => {
      if (node.type === 'image') {
        const image = node as { url: string; alt?: string };
        const loc = at(node);
        if (isExternalUrl(image.url)) {
          if (!isSafeImageScheme(image.url)) {
            diagnostics.push({ severity: 'error', code: 'UNSAFE_URL', file, ...loc, message: `Unsafe image URL "${image.url}".` });
          } else if (isRemoteUrl(image.url)) {
            diagnostics.push({
              severity: 'warning',
              code: 'REMOTE_IMAGE',
              file,
              ...loc,
              message: `Remote image is not embedded: ${image.url}`,
              hint: 'Download the image and reference it locally for self-contained or offline reports.',
            });
          }
        } else if (!localAssetPath(image.url, doc)) {
          diagnostics.push({
            severity: 'error',
            code: 'MISSING_IMAGE',
            file,
            ...loc,
            message: `Image not found: ${image.url}`,
            hint: 'Check the relative path from the Markdown source file and keep it inside the asset root (use --asset-root to widen).',
          });
        }
        if (!image.alt?.trim()) {
          diagnostics.push({
            severity: 'warning',
            code: 'MISSING_ALT',
            file,
            ...loc,
            message: `Image is missing alt text: ${image.url}`,
            hint: 'Add a short description in ![alt](path).',
          });
        }
        return;
      }

      if (node.type === 'link') {
        const link = node as { url: string };
        const loc = at(node);
        const url = link.url;
        if (isExternalUrl(url)) {
          if (!isSafeScheme(url)) {
            diagnostics.push({ severity: 'error', code: 'UNSAFE_URL', file, ...loc, message: `Unsafe link URL "${url}".` });
          }
          return;
        }
        if (url.startsWith('#')) {
          const anchor = decodeURIComponent(url.slice(1));
          if (anchor && !doc.headings.some((heading) => heading.id === anchor)) {
            diagnostics.push({
              severity: 'warning',
              code: 'BROKEN_ANCHOR',
              file,
              ...loc,
              message: `Anchor not found: #${anchor}`,
              hint: 'Check the heading text or use a custom {#id}.',
            });
          }
          return;
        }
        const [rawPath, rawHash] = url.split('#', 2);
        const pathPart = rawPath.split('?')[0];
        let decoded = pathPart;
        try { decoded = decodeURIComponent(pathPart); } catch {}
        if (/\.md$/i.test(decoded)) {
          const anchor = rawHash ? decodeURIComponent(rawHash) : undefined;
          let targetDoc: ParsedDoc | undefined;
          let targetLabel = decoded;
          if (isFile) {
            const targetPath = resolve(dirname(doc.sourcePath), decoded);
            targetDoc = loadDoc(targetPath);
            if (!targetDoc && !existsSync(targetPath)) {
              diagnostics.push({
                severity: 'error',
                code: 'BROKEN_LINK',
                file,
                ...loc,
                message: `Link target not found: ${url}`,
                hint: 'Check the relative path or make sure the target file exists.',
              });
              return;
            }
            targetLabel = basename(targetPath);
          } else {
            const targetOut = posix.normalize(posix.join(posix.dirname(doc.outFile.replace(/\\/g, '/')), decoded.replace(/\.md$/i, '.html')));
            targetDoc = byOutFile.get(targetOut);
            targetLabel = targetOut;
          }
          if (!targetDoc) {
            diagnostics.push({
              severity: 'error',
              code: 'BROKEN_LINK',
              file,
              ...loc,
              message: `Link target not found: ${url}`,
              hint: 'Check the relative path or make sure the target page exists.',
            });
          } else if (anchor && !targetDoc.headings.some((heading) => heading.id === anchor)) {
            diagnostics.push({
              severity: 'warning',
              code: 'BROKEN_ANCHOR',
              file,
              ...loc,
              message: `Anchor not found in ${targetLabel}: #${anchor}`,
              hint: 'Match the heading text or its custom {#id}.',
            });
          }
          return;
        }
        const targetPath = resolve(dirname(doc.sourcePath), decoded);
        if (!existsSync(targetPath)) {
          diagnostics.push({
            severity: 'error',
            code: 'BROKEN_LINK',
            file,
            ...loc,
            message: `Link target not found: ${url}`,
            hint: 'Check the relative path or make sure the target file exists.',
          });
        }
        return;
      }

      if (node.type === 'code') {
        const code = node as { lang?: string | null; value: string };
        if ((code.lang ?? '').trim().toLowerCase() === 'mermaid') {
          const result = renderMermaid(code.value);
          if (result.error) {
            diagnostics.push({
              severity: 'error',
              code: 'INVALID_MERMAID',
              file,
              ...at(node),
              message: `Invalid Mermaid diagram: ${result.error}`,
              hint: 'Fix the Mermaid syntax or check the supported diagram type.',
            });
          }
        }
        return;
      }

      if (node.type === 'html') {
        if (!options.allowRawHtml) {
          const issues = inspectRawHtml((node as { value: string }).value);
          if (issues.length > 0) {
            diagnostics.push({
              severity: 'warning',
              code: 'UNSAFE_RAW_HTML',
              file,
              ...at(node),
              message: `Raw HTML contains unsafe content: ${issues.map((issue) => issue.message).join('; ')}.`,
              hint: 'flowdoc sanitizes raw HTML when rendering by default; remove the unsafe markup or pass --allow-raw-html for trusted input.',
            });
          }
        }
        return;
      }

      const xref = asXref(node);
      if (xref) {
        const exists = xref.kind === 'src' ? sourceIds.has(xref.id) : xrefs.byKey.has(`${xref.kind}:${xref.id}`);
        if (!exists) {
          diagnostics.push({
            severity: 'error',
            code: 'BROKEN_XREF',
            file,
            ...at(node),
            message: `Cross-reference target not found: [@${xref.kind === 'src' ? 'source' : xref.kind}:${xref.id}]`,
            hint: xref.kind === 'src' ? `Add id: ${xref.id} to a sources entry in front matter, or fix the id.` : `Add id="${xref.id}" to a :::${xref.kind === 'fig' ? 'figure' : 'table'} block, or fix the id.`,
          });
        }
        return;
      }

      const reportBlock = asReportBlock(node);
      if (reportBlock?.kind === 'figure' && reportBlock.attrs.src) {
        const src = reportBlock.attrs.src;
        if (isExternalUrl(src)) {
          if (!isSafeImageScheme(src)) {
            diagnostics.push({ severity: 'error', code: 'UNSAFE_URL', file, ...at(node), message: `Unsafe image URL "${src}".` });
          } else if (isRemoteUrl(src)) {
            diagnostics.push({
              severity: 'warning',
              code: 'REMOTE_IMAGE',
              file,
              ...at(node),
              message: `Remote image is not embedded: ${src}`,
              hint: 'Download the image and reference it locally for self-contained or offline reports.',
            });
          }
        } else if (!localAssetPath(src, doc)) {
          diagnostics.push({ severity: 'error', code: 'MISSING_IMAGE', file, ...at(node), message: `Image not found: ${src}`, hint: 'Check the relative path from the Markdown source file and keep it inside the asset root (use --asset-root to widen).' });
        }
        if (!reportBlock.attrs.alt?.trim()) {
          diagnostics.push({
            severity: 'warning',
            code: 'MISSING_ALT',
            file,
            ...at(node),
            message: `Figure is missing alt text: ${src}`,
            hint: 'Add alt="..." to the :::figure block for accessibility.',
          });
        }
        return;
      }
      if (reportBlock?.kind === 'chart' && !reportBlock.attrs.src) {
        const tableNode = reportBlock.children.find((child) => child.type === 'table') as Table | undefined;
        if (!tableNode) {
          diagnostics.push({
            severity: 'error',
            code: 'INVALID_CHART',
            file,
            ...at(node),
            message: 'Chart block requires a src attribute or a Markdown table.',
            hint: 'Add src="./data.csv" or place a Markdown table inside the :::chart block.',
          });
        } else {
          const chart = renderChartSvg(dataTableFromMarkdownTable(tableNode), { type: reportBlock.attrs.type, x: reportBlock.attrs.x, y: reportBlock.attrs.y, width: chartSizeAttr(reportBlock.attrs.width), height: chartSizeAttr(reportBlock.attrs.height) });
          if (chart.error) {
            diagnostics.push({
              severity: 'error',
              code: 'INVALID_CHART',
              file,
              ...at(node),
              message: chart.error,
              hint: 'Use bar, line, pie, progress, or heatmap and ensure the selected columns contain numeric values.',
            });
          }
        }
        return;
      }
      if ((reportBlock?.kind === 'datatable' || reportBlock?.kind === 'chart') && reportBlock.attrs.src) {
        const loaded = loadDataTable(reportBlock.attrs.src, doc);
        if (loaded.error) {
          diagnostics.push({
            severity: 'error',
            code: loaded.error.startsWith('Data source not found') || loaded.error.startsWith('Unable to read') ? 'MISSING_DATA' : 'INVALID_DATA',
            file,
            ...at(node),
            message: loaded.error,
            hint: 'Check the src path (inside the asset root; use --asset-root to widen) and that the file is valid CSV, TSV, or JSON.',
          });
        } else if (reportBlock.kind === 'chart') {
          const chart = renderChartSvg(loaded.table!, { type: reportBlock.attrs.type, x: reportBlock.attrs.x, y: reportBlock.attrs.y, width: chartSizeAttr(reportBlock.attrs.width), height: chartSizeAttr(reportBlock.attrs.height) });
          if (chart.error) {
            diagnostics.push({
              severity: 'error',
              code: 'INVALID_CHART',
              file,
              ...at(node),
              message: chart.error,
              hint: 'Use bar, line, pie, progress, or heatmap and ensure the selected columns contain numeric values.',
            });
          }
        }
        return;
      }

      if (node.type === 'math' || node.type === 'inlineMath') {
        const math = node as { value: string };
        const html = mathHtml(math.value, node.type === 'math');
        if (html.includes('temml-error') || html.includes('math-error')) {
          diagnostics.push({
            severity: 'error',
            code: 'INVALID_MATH',
            file,
            ...at(node),
            message: 'Invalid LaTeX math expression.',
            hint: 'Check the TeX syntax inside $...$ or $$...$$.',
          });
        }
        return;
      }

      if (node.type === 'table') {
        const rows = node.children as { children: Nodes[] }[];
        const expected = rows[0]?.children.length ?? 0;
        for (const row of rows.slice(1)) {
          if (row.children.length !== expected) {
            diagnostics.push({
              severity: 'error',
              code: 'INVALID_TABLE',
              file,
              ...at(row as unknown as Nodes),
              message: `Table row has ${row.children.length} cells; header has ${expected}.`,
              hint: 'Make every table row have the same number of cells.',
            });
          }
        }
        return;
      }

      if (isFootnoteReference(node)) {
        if (!definedFootnotes.has(node.identifier)) {
          diagnostics.push({
            severity: 'error',
            code: 'MISSING_FOOTNOTE',
            file,
            ...at(node),
            message: `Footnote definition missing: [^${node.identifier}]`,
            hint: 'Add the matching footnote definition at the end of the document.',
          });
        }
        return;
      }

      if (node.type === 'text') {
        const text = node as { value: string };
        for (const match of text.value.matchAll(/\[\^([^\]\n]+)\]/g)) {
          if (!definedFootnotes.has(match[1])) {
            diagnostics.push({
              severity: 'error',
              code: 'MISSING_FOOTNOTE',
              file,
              ...at(node),
              message: `Footnote definition missing: [^${match[1]}]`,
              hint: 'Add the matching footnote definition at the end of the document.',
            });
          }
        }
      }
    });
  }

  diagnostics.sort((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0) || a.code.localeCompare(b.code));
  const hasError = diagnostics.some((diagnostic) => diagnostic.severity === 'error');
  const hasWarning = diagnostics.some((diagnostic) => diagnostic.severity === 'warning');
  return { ok: !hasError && !(options.strict && hasWarning), diagnostics };
}
