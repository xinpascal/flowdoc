import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.js';
import { themeCatalogCss, themeCss } from './themes.js';
import { buildDocx } from './docx.js';
import { renderPageHtml } from './html.js';
import { renderLlmsFullTxt, renderLlmsTxt } from './llms.js';
import { loadConfigPlugins } from './plugins.js';
import { buildPdf } from './pdf.js';
import { renderPlaygroundHtml } from './playground.js';
import { Rasterizer } from './raster.js';
import { docsRoot, loadSite } from './site.js';
import type { BuildOptions, ParsedDoc } from './types.js';
import { VERSION } from './version.js';

function copyContentAssets(from: string, to: string, skip: Set<string> = new Set()): void {
  if (!existsSync(from)) return;
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_') || entry.name === 'docs.config.json' || skip.has(entry.name)) continue;
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) {
      copyContentAssets(source, target);
      continue;
    }
    if (entry.isFile() && extname(entry.name).toLowerCase() !== '.md') {
      mkdirSync(dirname(target), { recursive: true });
      cpSync(source, target);
    }
  }
}

export interface BuildResult {
  site: string;
  pages: string[];
  pdf?: string;
  docx?: string;
  manifest?: string;
}

interface ManifestFileEntry {
  path: string;
  bytes: number;
  sha256: string;
}

function walkFiles(root: string, skipTop?: (name: string) => boolean): string[] {
  const files: string[] = [];
  const visit = (dir: string, depth: number): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (depth === 0 && skipTop?.(entry.name)) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path, depth + 1);
      else if (entry.isFile()) files.push(path);
    }
  };
  visit(root, 0);
  return files;
}

function manifestEntries(root: string, skipTop?: (name: string) => boolean, exclude?: Set<string>): ManifestFileEntry[] {
  return walkFiles(root, skipTop)
    .map((file) => {
      const rel = relative(root, file).replace(/\\/g, '/');
      const data = readFileSync(file);
      return { path: rel, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
    })
    .filter((entry) => !exclude?.has(entry.path));
}

function writeBuildManifest(options: BuildOptions, site: ReturnType<typeof loadSite>, out: string, formats: Set<string>, fileName: string): string {
  const manifestPath = join(out, 'manifest.json');
  const inputFiles = manifestEntries(options.input, (name) => name.startsWith('.') || name.startsWith('_') || name === 'node_modules');
  const outputFiles = manifestEntries(out, undefined, new Set(['manifest.json']));
  const manifest = {
    tool: 'flowdoc',
    version: VERSION,
    input: { path: basename(resolve(options.input)), files: inputFiles },
    options: {
      title: site.title,
      theme: site.defaultTheme,
      formats: [...formats],
      fileName,
      headingNumbers: site.headingNumbers,
      playground: site.playground,
      allowRawHtml: site.allowRawHtml,
      offline: site.offline,
      lang: site.lang,
      shiftHeadingLevelBy: site.shiftHeadingLevelBy,
    },
    outputs: outputFiles,
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifestPath;
}

export async function buildProject(options: BuildOptions): Promise<BuildResult> {
  await loadConfigPlugins(resolve(options.input));
  const site = loadSite(options.input, options.title, options.theme, options.headingNumbers, options.playground, options.allowRawHtml, options.offline, options.lang, options.shiftHeadingLevelBy);
  const out = options.out;
  const formats = new Set(options.formats);
  const result: BuildResult = { site: site.title, pages: [] };
  mkdirSync(out, { recursive: true });

  const fileName = options.fileName?.trim() || 'docs';
  const needsBrowser = formats.has('pdf') || formats.has('docx');
  if (needsBrowser) {
    const browser = await launchBrowser();
    try {
      if (formats.has('pdf')) {
        const path = join(out, `${fileName}.pdf`);
        await buildPdf(site, browser, path);
        result.pdf = path;
      }
      if (formats.has('docx')) {
        const path = join(out, `${fileName}.docx`);
        const rasterizer = new Rasterizer(browser, themeCss(site.theme));
        try {
          await buildDocx(site, rasterizer, path);
        } finally {
          await rasterizer.close();
        }
        result.docx = path;
      }
    } finally {
      await browser.close();
    }
  }

  if (formats.has('web')) {
    const outRoot = resolve(out);
    const { docsDir, homeDir } = docsRoot(options.input);
    copyContentAssets(docsDir, out);
    if (homeDir) copyContentAssets(homeDir, out);
    if (docsDir !== options.input) copyContentAssets(options.input, out, new Set(['docs', 'pages']));

    const fileSize = (url: string, doc: ParsedDoc): number | undefined => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return undefined;
      const clean = url.split(/[?#]/)[0];
      let decoded = clean;
      try { decoded = decodeURIComponent(clean); } catch {}
      const target = resolve(outRoot, dirname(doc.outFile), decoded);
      if (target !== outRoot && !target.startsWith(`${outRoot}${sep}`)) return undefined;
      try {
        return statSync(target).size;
      } catch {
        return undefined;
      }
    };

    for (const doc of site.docs) {
      const path = join(out, doc.outFile);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, renderPageHtml(site, doc, { fileSize, allowRawHtml: site.allowRawHtml, blockRemoteImages: site.offline }));
      result.pages.push(path);
    }
    const assetsDir = join(out, 'assets');
    mkdirSync(assetsDir, { recursive: true });
    const toolAssets = fileURLToPath(new URL('../assets', import.meta.url));
    cpSync(join(toolAssets, 'site.css'), join(assetsDir, 'site.css'));
    cpSync(join(toolAssets, 'site.js'), join(assetsDir, 'site.js'));
    cpSync(join(toolAssets, 'temml.css'), join(assetsDir, 'temml.css'));
    writeFileSync(join(assetsDir, 'theme.css'), themeCatalogCss(site.themes));
    writeFileSync(join(out, 'llms.txt'), renderLlmsTxt(site));
    writeFileSync(join(out, 'llms-full.txt'), renderLlmsFullTxt(site));
    if (site.playground) {
      cpSync(join(toolAssets, 'playground.css'), join(assetsDir, 'playground.css'));
      cpSync(join(toolAssets, 'playground.js'), join(assetsDir, 'playground.js'));
      const require = createRequire(import.meta.url);
      cpSync(require.resolve('@flowdoc/pele/global'), join(assetsDir, 'pele.global.js'));
      writeFileSync(join(out, 'playground.html'), renderPlaygroundHtml(site));
    }
  }
  if (options.manifest) {
    result.manifest = writeBuildManifest(options, site, out, formats, fileName);
  }
  return result;
}
