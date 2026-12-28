import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { checkInput } from './check.js';
import { diffReports } from './diff.js';
import { getTemplate, listTemplates } from './init.js';
import { buildReport, type ReportFormat } from './report.js';
import { serveProject, type ServeHandle } from './serve.js';
import { buildSlides, type SlidesFormat } from './slides.js';
import { VERSION } from './version.js';

interface ActivePreview {
  handle: ServeHandle;
  dir: string;
  input: string;
}

const PREVIEWS = new Map<string, ActivePreview>();

export async function closeAllPreviews(): Promise<string[]> {
  const urls = [...PREVIEWS.keys()];
  for (const url of urls) {
    const preview = PREVIEWS.get(url);
    if (!preview) continue;
    PREVIEWS.delete(url);
    try {
      await preview.handle.close();
    } catch {}
    try {
      rmSync(preview.dir, { recursive: true, force: true });
    } catch {}
  }
  return urls;
}

const TOOLS = [
  {
    name: 'check_report',
    description: 'Validate Markdown report links, images, footnotes, math, Mermaid, tables, containers, and report metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to a Markdown file or content directory.' },
        markdown: { type: 'string', description: 'Markdown content to check instead of path.' },
        allowRawHtml: { type: 'boolean', description: 'Treat raw HTML as trusted and skip raw-HTML warnings.' },
        strict: { type: 'boolean', description: 'Treat warnings as failures.' },
        assetRoot: { type: 'string', description: 'Directory that local asset paths must stay inside (default: input directory).' },
        shiftHeadingLevelBy: { type: 'number', description: 'Shift Markdown heading levels by an integer.' },
      },
    },
  },
  {
    name: 'render_report',
    description: 'Render a Markdown report into a self-contained HTML report, PDF, and/or DOCX.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the Markdown report file.' },
        markdown: { type: 'string', description: 'Markdown content to render instead of path.' },
        formats: {
          type: 'array',
          items: { type: 'string', enum: ['html', 'pdf', 'docx'] },
          description: 'Output formats (default: html).',
        },
        out: { type: 'string', description: 'Output file or directory.' },
        theme: { type: 'string', description: 'Theme preset name or JSON theme file.' },
        title: { type: 'string', description: 'Override the report title.' },
        allowRawHtml: { type: 'boolean', description: 'Trust raw HTML and render it without sanitizing.' },
        noScript: { type: 'boolean', description: 'Emit HTML without scripts and with a strict no-script CSP.' },
        manifest: { type: 'boolean', description: 'Write a deterministic .manifest.json next to the outputs with input/output hashes and options.' },
        assetRoot: { type: 'string', description: 'Directory that local asset paths must stay inside (default: report directory).' },
        lang: { type: 'string', description: 'HTML language tag (default: front matter lang or en).' },
        shiftHeadingLevelBy: { type: 'number', description: 'Shift Markdown heading levels by an integer.' },
        redact: { type: 'array', items: { type: 'string' }, description: 'Regex patterns to replace in the source before rendering.' },
        redactPlaceholder: { type: 'string', description: 'Replacement text for redacted matches (default: [REDACTED]).' },
        offline: { type: 'boolean', description: 'Block remote images and tighten CSP for offline handoff.' },
      },
    },
  },
  {
    name: 'render_slides',
    description: 'Render a Markdown file split on --- into a self-contained HTML slide deck and/or landscape PDF.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the Markdown file.' },
        markdown: { type: 'string', description: 'Markdown content to render instead of path.' },
        formats: {
          type: 'array',
          items: { type: 'string', enum: ['html', 'pdf'] },
          description: 'Output formats (default: html).',
        },
        out: { type: 'string', description: 'Output file or directory.' },
        theme: { type: 'string', description: 'Theme preset name or JSON theme file.' },
        title: { type: 'string', description: 'Override the deck title.' },
        allowRawHtml: { type: 'boolean', description: 'Trust raw HTML and render it without sanitizing.' },
        noScript: { type: 'boolean', description: 'Omit navigation scripts and use a strict no-script CSP.' },
        redact: { type: 'array', items: { type: 'string' }, description: 'Regex patterns to replace in the source before rendering.' },
        redactPlaceholder: { type: 'string', description: 'Replacement text for redacted matches (default: [REDACTED]).' },
        offline: { type: 'boolean', description: 'Block remote images and tighten CSP for offline handoff.' },
        manifest: { type: 'boolean', description: 'Write a deterministic .manifest.json next to the outputs.' },
        assetRoot: { type: 'string', description: 'Directory that local asset paths must stay inside (default: deck directory).' },
        lang: { type: 'string', description: 'HTML language tag (default: front matter lang or en).' },
        shiftHeadingLevelBy: { type: 'number', description: 'Shift Markdown heading levels by an integer.' },
      },
    },
  },
  {
    name: 'preview_report',
    description: 'Start a local live-reload preview server for a Markdown report or content directory and return its URL.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to a Markdown report file or content directory.' },
        markdown: { type: 'string', description: 'Markdown content to preview instead of path.' },
        port: { type: 'number', description: 'Port to listen on (default: 0, an available port).' },
        watch: { type: 'boolean', description: 'Rebuild on file changes (default: true).' },
        theme: { type: 'string', description: 'Theme preset name or JSON theme file.' },
        allowRawHtml: { type: 'boolean', description: 'Trust raw HTML in Markdown.' },
        headingNumbers: { type: 'boolean', description: 'Number headings for site builds.' },
        playground: { type: 'boolean', description: 'Include the Mermaid playground for site builds.' },
        shiftHeadingLevelBy: { type: 'number', description: 'Shift Markdown heading levels by an integer.' },
      },
    },
  },
  {
    name: 'stop_preview',
    description: 'Stop a preview server started by preview_report (all previews when url is omitted).',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Preview URL returned by preview_report.' },
      },
    },
  },
  {
    name: 'list_templates',
    description: 'List available agent report templates.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_template',
    description: 'Read a report template by name, including its report.md, README, and sample data files.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Template name from list_templates.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'diff_reports',
    description: 'Compare two Markdown report versions and return metadata, block, and line-level changes.',
    inputSchema: {
      type: 'object',
      properties: {
        oldPath: { type: 'string', description: 'Path to the previous Markdown report.' },
        newPath: { type: 'string', description: 'Path to the updated Markdown report.' },
      },
      required: ['oldPath', 'newPath'],
    },
  },
  {
    name: 'read_review',
    description: 'Read the human review decision JSON saved for a Markdown report.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the Markdown report file.' },
      },
      required: ['path'],
    },
  },
];

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`Missing required string argument: ${name}`);
  return value.trim();
}

function markdownInput(args: Record<string, unknown>, tempDirs: string[]): string {
  if (typeof args.path === 'string' && args.path.trim() !== '') return resolve(args.path.trim());
  if (typeof args.markdown !== 'string') throw new Error('Provide either path or markdown.');
  const dir = mkdtempSync(join(tmpdir(), 'flowdoc-mcp-md-'));
  tempDirs.push(dir);
  const path = join(dir, 'report.md');
  writeFileSync(path, args.markdown);
  return path;
}

function cleanupTempDirs(dirs: string[]): void {
  for (const dir of dirs) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  if (name === 'check_report') {
    const tempDirs: string[] = [];
    try {
      const input = markdownInput(args, tempDirs);
      if (!existsSync(input)) throw new Error(`Input not found: ${input}`);
      return checkInput(input, { allowRawHtml: args.allowRawHtml === true, strict: args.strict === true, assetRoot: typeof args.assetRoot === 'string' ? args.assetRoot : undefined, shiftHeadingLevelBy: typeof args.shiftHeadingLevelBy === 'number' ? args.shiftHeadingLevelBy : undefined });
    } finally {
      cleanupTempDirs(tempDirs);
    }
  }
  if (name === 'render_report') {
    const tempDirs: string[] = [];
    try {
      const input = markdownInput(args, tempDirs);
      const formats = Array.isArray(args.formats) ? args.formats.filter((item): item is ReportFormat => item === 'html' || item === 'pdf' || item === 'docx') : undefined;
      const result = await buildReport({
        input,
        formats,
        out: typeof args.out === 'string' ? args.out : undefined,
        theme: typeof args.theme === 'string' ? args.theme : undefined,
        title: typeof args.title === 'string' ? args.title : undefined,
        allowRawHtml: args.allowRawHtml === true,
        noScript: args.noScript === true,
        manifest: args.manifest === true,
        assetRoot: typeof args.assetRoot === 'string' ? args.assetRoot : undefined,
        redact: Array.isArray(args.redact) ? args.redact.filter((item): item is string => typeof item === 'string') : undefined,
        redactPlaceholder: typeof args.redactPlaceholder === 'string' ? args.redactPlaceholder : undefined,
        offline: args.offline === true,
      });
      return { ok: true, outputs: result.outputs, ...(result.manifestPath ? { manifest: result.manifestPath } : {}) };
    } finally {
      cleanupTempDirs(tempDirs);
    }
  }
  if (name === 'render_slides') {
    const tempDirs: string[] = [];
    try {
      const input = markdownInput(args, tempDirs);
      const formats = Array.isArray(args.formats) ? args.formats.filter((item): item is SlidesFormat => item === 'html' || item === 'pdf') : undefined;
      const result = await buildSlides({
        input,
        formats,
        out: typeof args.out === 'string' ? args.out : undefined,
        theme: typeof args.theme === 'string' ? args.theme : undefined,
        title: typeof args.title === 'string' ? args.title : undefined,
        allowRawHtml: args.allowRawHtml === true,
        noScript: args.noScript === true,
        redact: Array.isArray(args.redact) ? args.redact.filter((item): item is string => typeof item === 'string') : undefined,
        redactPlaceholder: typeof args.redactPlaceholder === 'string' ? args.redactPlaceholder : undefined,
        offline: args.offline === true,
        manifest: args.manifest === true,
        assetRoot: typeof args.assetRoot === 'string' ? args.assetRoot : undefined,
        lang: typeof args.lang === 'string' ? args.lang : undefined,
        shiftHeadingLevelBy: typeof args.shiftHeadingLevelBy === 'number' ? args.shiftHeadingLevelBy : undefined,
      });
      return { ok: true, slides: result.slides, outputs: result.outputs, ...(result.manifestPath ? { manifest: result.manifestPath } : {}) };
    } finally {
      cleanupTempDirs(tempDirs);
    }
  }
  if (name === 'preview_report') {
    const port = typeof args.port === 'number' && Number.isInteger(args.port) && args.port >= 0 && args.port <= 65535 ? args.port : 0;
    const fromMarkdown = typeof args.markdown === 'string' && !(typeof args.path === 'string' && args.path.trim() !== '');
    let input: string;
    let dir: string;
    if (fromMarkdown) {
      dir = mkdtempSync(join(tmpdir(), 'flowdoc-preview-'));
      input = join(dir, 'report.md');
      writeFileSync(input, args.markdown as string);
    } else {
      input = resolve(requireString(args.path, 'path'));
      if (!existsSync(input)) throw new Error(`Preview input not found: ${args.path}`);
      dir = mkdtempSync(join(tmpdir(), 'flowdoc-preview-'));
    }
    try {
      const handle = await serveProject({
        input,
        out: join(dir, 'out'),
        port,
        watch: args.watch !== false,
        theme: typeof args.theme === 'string' ? args.theme : undefined,
        allowRawHtml: args.allowRawHtml === true,
        headingNumbers: args.headingNumbers === true,
        playground: args.playground === true,
        shiftHeadingLevelBy: typeof args.shiftHeadingLevelBy === 'number' ? args.shiftHeadingLevelBy : undefined,
      });
      PREVIEWS.set(handle.url, { handle, dir, input });
      return { ok: true, url: handle.url, port: handle.port, input: fromMarkdown ? 'markdown' : input, kind: fromMarkdown || statSync(input).isFile() ? 'report' : 'site' };
    } catch (error) {
      rmSync(dir, { recursive: true, force: true });
      throw error;
    }
  }
  if (name === 'stop_preview') {
    if (typeof args.url === 'string' && args.url.trim() !== '') {
      const url = args.url.trim();
      const preview = PREVIEWS.get(url);
      if (!preview) throw new Error(`Preview not found: ${url}`);
      PREVIEWS.delete(url);
      await preview.handle.close();
      rmSync(preview.dir, { recursive: true, force: true });
      return { ok: true, stopped: [url] };
    }
    return { ok: true, stopped: await closeAllPreviews() };
  }
  if (name === 'list_templates') {
    return { templates: listTemplates() };
  }
  if (name === 'get_template') {
    return getTemplate(requireString(args.name, 'name'));
  }
  if (name === 'diff_reports') {
    return diffReports(resolve(requireString(args.oldPath, 'oldPath')), resolve(requireString(args.newPath, 'newPath')));
  }
  if (name === 'read_review') {
    const path = resolve(requireString(args.path, 'path'));
    const reviewPath = join(dirname(path), `${basename(path).replace(/\.md$/i, '')}.review.json`);
    const currentHash = existsSync(path) ? createHash('sha256').update(readFileSync(path, 'utf8')).digest('hex') : undefined;
    if (!existsSync(reviewPath)) return { ok: true, exists: false, path: reviewPath, review: null, currentHash };
    const review = JSON.parse(readFileSync(reviewPath, 'utf8')) as Record<string, unknown>;
    const stale = Boolean(currentHash && typeof review.reportHash === 'string' && review.reportHash !== currentHash);
    return { ok: true, exists: true, path: reviewPath, review, currentHash, stale };
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleMcpMessage(message: unknown): Promise<unknown | undefined> {
  if (!message || typeof message !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const request = message as { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
  if (request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return { jsonrpc: '2.0', id: request.id ?? null, error: { code: -32600, message: 'Invalid Request' } };
  }
  if (request.id === undefined || request.id === null) return undefined;

  if (request.method === 'initialize') {
    const protocolVersion = typeof request.params?.protocolVersion === 'string' ? request.params.protocolVersion : '2024-11-05';
    return {
      jsonrpc: '2.0',
      id: request.id,
      result: {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'flowdoc', version: VERSION },
      },
    };
  }
  if (request.method === 'ping') return { jsonrpc: '2.0', id: request.id, result: {} };
  if (request.method === 'tools/list') return { jsonrpc: '2.0', id: request.id, result: { tools: TOOLS } };
  if (request.method === 'tools/call') {
    const params = request.params ?? {};
    const name = typeof params.name === 'string' ? params.name : '';
    const args = params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
    try {
      const result = await callTool(name, args);
      return {
        jsonrpc: '2.0',
        id: request.id,
        result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError: false },
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id: request.id,
        result: { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true },
      };
    }
  }
  return { jsonrpc: '2.0', id: request.id, error: { code: -32601, message: `Method not found: ${request.method}` } };
}

export async function startMcpServer(input = process.stdin, output = process.stdout): Promise<void> {
  const rl = createInterface({ input });
  let chain = Promise.resolve();
  rl.on('line', (line) => {
    chain = chain.then(async () => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let message: unknown;
      try {
        message = JSON.parse(trimmed);
      } catch {
        output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
        return;
      }
      const response = await handleMcpMessage(message);
      if (response !== undefined) output.write(`${JSON.stringify(response)}\n`);
    });
  });
  await new Promise<void>((resolveClose) => rl.on('close', () => resolveClose()));
  await chain;
  await closeAllPreviews();
}
