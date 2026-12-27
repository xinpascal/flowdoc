import { existsSync, readFileSync, statSync, watch, type FSWatcher } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import type { AddressInfo } from 'node:net';
import { buildProject } from './build.js';
import { buildReport } from './report.js';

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

export interface ServeOptions {
  input: string;
  out?: string;
  port?: number;
  host?: string;
  watch?: boolean;
  theme?: string;
  headingNumbers?: boolean;
  playground?: boolean;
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
      })
    : buildProject({
        input: inputPath,
        out,
        formats: ['web'],
        theme: options.theme,
        headingNumbers: options.headingNumbers,
        playground: options.playground,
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

  return { url: `http://${host}:${port}/`, port, rebuild, close };
}
