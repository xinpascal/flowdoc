import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync, watch, writeFileSync, type FSWatcher } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import type { AddressInfo } from 'node:net';
import { buildProject } from './build.js';
import { splitFrontmatter } from './markdown.js';
import { buildReport } from './report.js';
import { parseReportMetadata } from './reportMeta.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const LIVE_RELOAD = `<script>(() => { const events = new EventSource('/__flowdoc/events'); events.addEventListener('refresh', () => location.reload()); })();</script>`;

const MAX_REVIEW_BYTES = 64 * 1024;

function openInBrowser(url: string): void {
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Opening the browser is best-effort.
  }
}

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_REVIEW_BYTES) {
        rejectBody(new Error('Request body too large.'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Request body must be a JSON object.');
        resolveBody(parsed as Record<string, unknown>);
      } catch (error) {
        rejectBody(error instanceof Error ? error : new Error('Invalid JSON body.'));
      }
    });
    request.on('error', rejectBody);
  });
}

function reviewPathFor(inputPath: string): string {
  return join(dirname(inputPath), `${basename(inputPath).replace(/\.md$/i, '')}.review.json`);
}

export interface ServeOptions {
  input: string;
  out?: string;
  port?: number;
  host?: string;
  watch?: boolean;
  theme?: string;
  headingNumbers?: boolean;
  playground?: boolean;
  allowRawHtml?: boolean;
  offline?: boolean;
  lang?: string;
  redact?: string[];
  redactPlaceholder?: string;
  assetRoot?: string;
  shiftHeadingLevelBy?: number;
  open?: boolean;
}

export interface ServeHandle {
  url: string;
  port: number;
  rebuild: () => Promise<void>;
  close: () => Promise<void>;
}

export async function serveProject(options: ServeOptions): Promise<ServeHandle> {
  const inputPath = resolve(options.input);
  if (!existsSync(inputPath)) throw new Error(`flowdoc serve input not found: ${options.input}`);
  const inputStat = statSync(inputPath);
  const isReportFile = inputStat.isFile();
  if (isReportFile && !/\.md$/i.test(inputPath)) {
    throw new Error(`flowdoc serve expects a directory or a Markdown report file: ${options.input}`);
  }
  const watchDir = isReportFile ? dirname(inputPath) : inputPath;
  const out = resolve(options.out ?? '.flowdoc/preview');
  const host = options.host ?? '127.0.0.1';
  const requestedPort = options.port ?? 3000;

  const build = (): Promise<unknown> => (isReportFile
    ? buildReport({
        input: inputPath,
        out: join(out, 'index.html'),
        formats: ['html'],
        theme: options.theme,
        allowRawHtml: options.allowRawHtml,
        offline: options.offline,
        lang: options.lang,
        redact: options.redact,
        redactPlaceholder: options.redactPlaceholder,
        assetRoot: options.assetRoot,
        shiftHeadingLevelBy: options.shiftHeadingLevelBy,
      })
    : buildProject({
        input: inputPath,
        out,
        formats: ['web'],
        theme: options.theme,
        headingNumbers: options.headingNumbers,
        playground: options.playground,
        allowRawHtml: options.allowRawHtml,
        offline: options.offline,
        lang: options.lang,
        shiftHeadingLevelBy: options.shiftHeadingLevelBy,
      }));

  const clients = new Set<ServerResponse>();
  let rebuilding = false;
  let pending = false;
  const notify = (): void => {
    for (const response of clients) response.write('event: refresh\ndata: refresh\n\n');
  };
  const rebuild = async (): Promise<void> => {
    if (rebuilding) {
      pending = true;
      return;
    }
    rebuilding = true;
    try {
      await build();
    } catch (error) {
      console.error(`[flowdoc] rebuild failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      rebuilding = false;
      if (pending) {
        pending = false;
        void rebuild();
      }
    }
    notify();
  };

  await rebuild();

  const injectLiveReload = (html: string): string => (html.includes('</body>') ? html.replace('</body>', `${LIVE_RELOAD}</body>`) : `${html}${LIVE_RELOAD}`);

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', `http://${host}`);
    if (url.pathname === '/__flowdoc/events') {
      response.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
      });
      response.write(': connected\n\n');
      clients.add(response);
      request.on('close', () => clients.delete(response));
      return;
    }
    if (url.pathname === '/__flowdoc/health') {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ ok: true }));
      return;
    }
    if (url.pathname === '/__flowdoc/review') {
      if (!isReportFile) {
        sendJson(response, 404, { ok: false, error: 'Review endpoint is only available for a single Markdown report.' });
        return;
      }
      const reviewPath = reviewPathFor(inputPath);
      if (request.method === 'GET') {
        const currentHash = createHash('sha256').update(readFileSync(inputPath, 'utf8')).digest('hex');
        if (!existsSync(reviewPath)) {
          sendJson(response, 200, { ok: true, exists: false, path: reviewPath, review: null, currentHash });
          return;
        }
        try {
          const savedReview = JSON.parse(readFileSync(reviewPath, 'utf8')) as Record<string, unknown>;
          const stale = typeof savedReview.reportHash === 'string' && savedReview.reportHash !== currentHash;
          sendJson(response, 200, { ok: true, exists: true, path: reviewPath, review: savedReview, currentHash, stale });
        } catch {
          sendJson(response, 500, { ok: false, error: 'Unable to read the saved review.' });
        }
        return;
      }
      if (request.method !== 'POST') {
        response.setHeader('allow', 'GET, POST');
        sendJson(response, 405, { ok: false, error: 'Method not allowed.' });
        return;
      }
      void readJsonBody(request)
        .then((body) => {
          const decision = body.decision;
          if (decision !== 'approved' && decision !== 'changes-requested') {
            sendJson(response, 400, { ok: false, error: 'decision must be "approved" or "changes-requested".' });
            return;
          }
          const raw = readFileSync(inputPath, 'utf8');
          const { data } = splitFrontmatter(raw);
          const meta = parseReportMetadata(data as Record<string, unknown>);
          if (body.sectionComments !== undefined && !Array.isArray(body.sectionComments)) {
            sendJson(response, 400, { ok: false, error: 'sectionComments must be an array.' });
            return;
          }
          const reviewer = typeof body.reviewer === 'string' ? body.reviewer.trim().slice(0, 200) : '';
          const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 10000) : '';
          const sectionComments = Array.isArray(body.sectionComments)
            ? body.sectionComments.slice(0, 50).flatMap((item) => {
                if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
                const record = item as Record<string, unknown>;
                const text = typeof record.comment === 'string' ? record.comment.trim().slice(0, 5000) : '';
                if (!text) return [];
                return [{
                  section: typeof record.section === 'string' ? record.section.trim().slice(0, 300) : '',
                  headingId: typeof record.headingId === 'string' ? record.headingId.trim().slice(0, 120) : '',
                  comment: text,
                }];
              })
            : [];
          const reviewedAt = typeof body.reviewedAt === 'string' && !Number.isNaN(Date.parse(body.reviewedAt)) ? body.reviewedAt : new Date().toISOString();
          const review = {
            report: basename(inputPath),
            reportHash: createHash('sha256').update(raw).digest('hex'),
            title: meta.title,
            version: meta.version,
            decision,
            reviewer,
            comment,
            sectionComments,
            reviewedAt,
            savedAt: new Date().toISOString(),
          };
          writeFileSync(reviewPath, `${JSON.stringify(review, null, 2)}\n`);
          sendJson(response, 200, { ok: true, path: reviewPath, review, currentHash: review.reportHash, stale: false });
        })
        .catch((error: unknown) => {
          sendJson(response, 400, { ok: false, error: error instanceof Error ? error.message : 'Invalid review request.' });
        });
      return;
    }
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400);
      response.end('Bad request');
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const target = resolve(out, `.${pathname}`);
    if (target !== out && !target.startsWith(`${out}${sep}`)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }
    let file = target;
    if (!existsSync(file) && !extname(file)) {
      if (existsSync(`${file}.html`)) file = `${file}.html`;
      else if (existsSync(join(file, 'index.html'))) file = join(file, 'index.html');
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    const extension = extname(file).toLowerCase();
    let data = readFileSync(file);
    if (extension === '.html') data = Buffer.from(injectLiveReload(data.toString('utf8')));
    response.writeHead(200, {
      'content-type': MIME[extension] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    response.end(data);
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(requestedPort, host, () => {
      server.off('error', rejectListen);
      resolveListen();
    });
  });
  const address = server.address() as AddressInfo;
  const port = address.port;

  let watcher: FSWatcher | undefined;
  let changeTimer: NodeJS.Timeout | undefined;
  if (options.watch !== false) {
    const outRelative = relative(watchDir, out);
    const ignorePrefix = outRelative && !outRelative.startsWith('..') ? outRelative : undefined;
    const onChange = (filename: string | null): void => {
      if (isReportFile && filename && filename !== basename(inputPath)) return;
      if (ignorePrefix && filename && (filename === ignorePrefix || filename.startsWith(`${ignorePrefix}${sep}`))) return;
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => { void rebuild(); }, 120);
    };
    try {
      if (isReportFile) {
        watcher = watch(watchDir, (_event, filename) => onChange(filename ? String(filename) : null));
      } else {
        watcher = watch(inputPath, { recursive: true }, (_event, filename) => onChange(filename ? String(filename) : null));
      }
      watcher.on('error', () => {});
    } catch {
      // File watching may be unavailable on some platforms; initial build still works.
    }
  }

  const close = async (): Promise<void> => {
    if (changeTimer) clearTimeout(changeTimer);
    watcher?.close();
    for (const response of clients) response.end();
    clients.clear();
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  };

  const url = `http://${host}:${port}/`;
  if (options.open) openInBrowser(url);
  return { url, port, rebuild, close };
}
