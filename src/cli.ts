#!/usr/bin/env node
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { buildProject } from './build.js';
import { checkInput } from './check.js';
import { diffReports, renderDiffHtml, renderDiffText } from './diff.js';
import { initProject, listTemplates } from './init.js';
import { startMcpServer } from './mcp.js';
import { addRegistryBlock, getRegistryBlock, listRegistryBlocks } from './blockRegistry.js';
import { loadBlockPlugins, loadConfigPlugins } from './plugins.js';
import { getFlowdocSkillDirectory, installFlowdocSkill, readFlowdocSkill } from './skill.js';
import { VERSION } from './version.js';
import { serveProject } from './serve.js';
import { buildReport, type ReportFormat } from './report.js';
import { buildSlides, type SlidesFormat } from './slides.js';

const HELP = `flowdoc ${VERSION} — convert a Markdown docs directory to a static site, PDF, and DOCX

Usage:
  flowdoc build <input> [options]
  flowdoc report <input.md> [options]
  flowdoc slides <input.md> [options]
  flowdoc check <input> [--json]
  flowdoc diff <old.md> <new.md> [options]
  flowdoc serve <input-dir> [options]
  flowdoc init <dir> --template <name>
  flowdoc mcp
  flowdoc block <list|show|add> [options]
  flowdoc skill <show|path|install> [options]
  flowdoc --version

Options:
  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: web,pdf,docx)
  --title <title>        Site/document title (default: docs.config.json title or input folder name)
  --name <name>          Base name for PDF/DOCX files (default: docs)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --heading-numbers      Number headings automatically (also docs.config.json "headingNumbers": true)
  --playground           Generate a static Mermaid playground page (web output)
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --plugin <file>        Load a custom block plugin module (repeatable)
  --manifest             Write manifest.json in the build output with hashes and options
  --offline              Block remote images (replace with alt text)
  --lang <code>          HTML language tag (default: docs.config.json "lang" or en)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer
  -h, --help             Show this help

Report options:
  -o, --out <path>       Output file or directory (default: report.html)
  -f, --format <list>    Comma-separated formats: html,pdf,docx (default: html)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --title <title>        Override the report title
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --no-script            Omit scripts and use a strict no-script CSP (HTML)
  --manifest             Write a .manifest.json next to outputs with hashes and options
  --redact <pattern>     Replace regex matches in the source before rendering (repeatable)
  --redact-placeholder <text>  Replacement text for redacted matches (default: [REDACTED])
  --offline              Block remote images and tighten CSP for offline handoff
  --asset-root <dir>     Allow local assets only inside this directory (default: input dir)
  --lang <code>          HTML language tag (default: front matter lang or en)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer
  --json                 Print a machine-readable output manifest

Slides options:
  -o, --out <path>       Output file or directory (default: slides.html)
  -f, --format <list>    Comma-separated formats: html,pdf (default: html)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --title <title>        Override the deck title
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --no-script            Omit navigation scripts and use a strict no-script CSP
  --redact <pattern>     Replace regex matches in the source before rendering (repeatable)
  --redact-placeholder <text>  Replacement text for redacted matches (default: [REDACTED])
  --offline              Block remote images and tighten CSP for offline handoff
  --manifest             Write a .manifest.json next to outputs with hashes and options
  --asset-root <dir>     Allow local assets only inside this directory (default: input dir)
  --lang <code>          HTML language tag (default: front matter lang or en)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer
  --json                 Print a machine-readable output manifest

Diff options:
  -o, --out <path>       Write .html (self-contained diff page), .json, or text patch
  --json                 Print a machine-readable diff
  --theme <name|file>    Theme preset name or JSON theme file for HTML output
  --title <title>        Override the HTML diff title

Init options:
  --template <name>      Template name (or --list to list templates)
  --force                Overwrite an existing report.md
  --list                 List available report templates

Serve options:
  -o, --out <dir>        Preview output directory (default: .flowdoc/preview)
  --port <port>          Port to listen on (default: 3000)
  --watch                Rebuild on changes (default: on; use --no-watch to disable)
  --theme <name|file>    Theme preset name or JSON theme file
  --heading-numbers      Number headings automatically in build metadata
  --playground           Generate the Mermaid Playground page
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --offline              Block remote images and tighten CSP for offline previews
  --lang <code>          HTML language tag (default: config/front matter or en)
  --redact <pattern>     Replace regex matches in the source before previewing (repeatable)
  --redact-placeholder <text>  Replacement text for redacted matches (default: [REDACTED])
  --asset-root <dir>     Allow local assets only inside this directory (report previews)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer
  --open                 Open the preview URL in the default browser

Skill options:
  flowdoc skill path                     Print the packaged skill directory
  flowdoc skill show                     Print the skill instructions (SKILL.md)
  flowdoc skill install [--dir <dir>] [--force]
                                         Install the skill (default: .claude/skills/flowdoc)

Block options:
  flowdoc block list [--json]            List blocks in the official registry
  flowdoc block show <name> [--json]     Show block metadata and attributes
  flowdoc block add <name> [--out <dir>] [--force]
                                         Copy a registry block into a project

Check options:
  --json                 Print machine-readable diagnostics
  --strict               Treat warnings as failures (exit code 1)
  --allow-raw-html       Suppress raw-HTML safety warnings for trusted input
  --asset-root <dir>     Allow local assets only inside this directory (default: input dir)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer

Input layout:
  <input>/docs/**/*.md    Documentation pages (or <input>/**/*.md when there is no docs/ folder)
  <input>/pages/index.md  Optional home page
  <input>/docs.config.json Optional { "title": "...", "theme": "nord", "headingNumbers": true }
  Markdown front matter: title, description, order
  Unnumbered heading: append <!-- no-number --> or {#no-number} to a heading (subheadings inherit it)
`;

function parseReportFormats(value: string): ReportFormat[] {
  const allowed = new Set(['html', 'pdf', 'docx']);
  const list = value.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  for (const item of list) {
    if (!allowed.has(item)) throw new Error(`Unknown report format "${item}". Use html, pdf, and/or docx.`);
  }
  if (list.length === 0) throw new Error('At least one format is required.');
  return list as ReportFormat[];
}

function parseShiftHeadingLevel(value: string): number {
  const trimmed = value.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) throw new Error(`--shift-heading-level-by must be an integer (for example -1 or 1), got "${value}"`);
  return Number.parseInt(trimmed, 10);
}

function parseSlidesFormats(value: string): SlidesFormat[] {
  const allowed = new Set(['html', 'pdf']);
  const list = value.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  for (const item of list) {
    if (!allowed.has(item)) throw new Error(`Unknown slides format "${item}". Use html and/or pdf.`);
  }
  if (list.length === 0) throw new Error('At least one format is required.');
  return list as SlidesFormat[];
}

function parseFormats(value: string): Array<'web' | 'pdf' | 'docx'> {
  const allowed = new Set(['web', 'pdf', 'docx']);
  const list = value.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  for (const item of list) {
    if (!allowed.has(item)) throw new Error(`Unknown format "${item}". Use web, pdf, and/or docx.`);
  }
  if (list.length === 0) throw new Error('At least one format is required.');
  return list as Array<'web' | 'pdf' | 'docx'>;
}

function extractPluginArgs(input: string[]): { args: string[]; plugins: string[] } {
  const args: string[] = [];
  const plugins: string[] = [];
  for (let i = 0; i < input.length; i++) {
    const arg = input[i];
    if (arg === '--plugin') {
      const value = input[++i];
      if (value === undefined) throw new Error('Missing value for --plugin');
      plugins.push(value);
    } else if (arg.startsWith('--plugin=')) {
      const value = arg.slice('--plugin='.length);
      if (!value) throw new Error('Missing value for --plugin');
      plugins.push(value);
    } else {
      args.push(arg);
    }
  }
  return { args, plugins };
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes('-v') || rawArgs.includes('--version')) {
    console.log(`flowdoc ${VERSION}`);
    return;
  }
  if (rawArgs.length === 0 || rawArgs.includes('-h') || rawArgs.includes('--help')) {
    console.log(HELP);
    return;
  }
  let args: string[];
  let pluginPaths: string[];
  try {
    const extracted = extractPluginArgs(rawArgs);
    args = extracted.args;
    pluginPaths = extracted.plugins;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
    return;
  }
  if (pluginPaths.length > 0) {
    try {
      await loadBlockPlugins(pluginPaths);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
      return;
    }
  }
  const command = args.shift()!;
  if (command === 'mcp') {
    await startMcpServer();
    return;
  }
  if (command === 'serve') {
    let input: string | undefined;
    let out: string | undefined;
    let port = 3000;
    let watchEnabled = true;
    let theme: string | undefined;
    let headingNumbers = false;
    let playground = false;
    let allowRawHtml = false;
    let open = false;
    let offline = false;
    let lang: string | undefined;
    let assetRoot: string | undefined;
    let redactPlaceholder: string | undefined;
    let shiftHeadingLevelBy: number | undefined;
    const redact: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      const take = (): string => {
        const value = args[++i];
        if (value === undefined) throw new Error(`Missing value for ${arg}`);
        return value;
      };
      try {
        if (arg === '-o' || arg === '--out') out = take();
        else if (arg === '--port') {
          const value = Number(take());
          if (!Number.isInteger(value) || value < 0 || value > 65535) throw new Error('Port must be an integer between 0 and 65535');
          port = value;
        } else if (arg === '--watch') watchEnabled = true;
        else if (arg === '--no-watch') watchEnabled = false;
        else if (arg === '--theme') theme = take();
        else if (arg === '--heading-numbers') headingNumbers = true;
        else if (arg === '--playground') playground = true;
        else if (arg === '--allow-raw-html') allowRawHtml = true;
        else if (arg === '--offline') offline = true;
        else if (arg === '--lang') lang = take();
        else if (arg === '--redact') redact.push(take());
        else if (arg === '--redact-placeholder') redactPlaceholder = take();
        else if (arg === '--asset-root') assetRoot = take();
        else if (arg === '--shift-heading-level-by') shiftHeadingLevelBy = parseShiftHeadingLevel(take());
        else if (arg.startsWith('--shift-heading-level-by=')) shiftHeadingLevelBy = parseShiftHeadingLevel(arg.slice('--shift-heading-level-by='.length));
        else if (arg === '--open') open = true;
        else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
        else if (input === undefined) input = arg;
        else throw new Error(`Unexpected argument ${arg}`);
      } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
        return;
      }
    }
    if (!input) {
      console.error('Missing input directory.');
      process.exitCode = 1;
      return;
    }
    const handle = await serveProject({
      input: resolve(input),
      out: out ? resolve(out) : undefined,
      port,
      watch: watchEnabled,
      theme,
      headingNumbers,
      playground,
      allowRawHtml,
      offline,
      lang,
      redact,
      redactPlaceholder,
      assetRoot,
      shiftHeadingLevelBy,
      open,
    });
    console.log(`Preview: ${handle.url}`);
    const shutdown = (): void => {
      void handle.close().finally(() => process.exit(0));
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    return;
  }
  if (command === 'diff') {
    const inputs: string[] = [];
    let out: string | undefined;
    let theme: string | undefined;
    let title: string | undefined;
    let json = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      const take = (): string => {
        const value = args[++i];
        if (value === undefined) throw new Error(`Missing value for ${arg}`);
        return value;
      };
      try {
        if (arg === '-o' || arg === '--out') out = take();
        else if (arg === '--theme') theme = take();
        else if (arg === '--title') title = take();
        else if (arg === '--json') json = true;
        else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
        else if (inputs.length < 2) inputs.push(arg);
        else throw new Error(`Unexpected argument ${arg}`);
      } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
        return;
      }
    }
    if (inputs.length !== 2) {
      console.error('Usage: flowdoc diff <old.md> <new.md> [--out <file>] [--json]');
      process.exitCode = 1;
      return;
    }
    try {
      const diff = diffReports(resolve(inputs[0]), resolve(inputs[1]));
      if (out) {
        const target = resolve(out);
        const extension = extname(target).toLowerCase();
        mkdirSync(dirname(target), { recursive: true });
        if (json || extension === '.json') {
          writeFileSync(target, `${JSON.stringify(diff, null, 2)}\n`);
          console.log(`JSON: ${target}`);
        } else if (extension === '.html' || extension === '.htm') {
          writeFileSync(target, renderDiffHtml(diff, { theme, title, baseDir: dirname(target) }));
          console.log(`HTML: ${target}`);
        } else {
          writeFileSync(target, renderDiffText(diff));
          console.log(`Diff: ${target}`);
        }
      } else if (json) {
        console.log(JSON.stringify(diff, null, 2));
      } else {
        process.stdout.write(renderDiffText(diff));
      }
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
    return;
  }
  if (command === 'skill') {
    const sub = args.shift() ?? 'show';
    const rest = args;
    try {
      if (sub === 'path') {
        console.log(getFlowdocSkillDirectory());
        return;
      }
      if (sub === 'show') {
        process.stdout.write(readFlowdocSkill());
        return;
      }
      if (sub === 'install') {
        let dir: string | undefined;
        let force = false;
        for (let i = 0; i < rest.length; i++) {
          const arg = rest[i];
          if (arg === '--force') force = true;
          else if (arg === '--dir' || arg === '-d') {
            const value = rest[++i];
            if (value === undefined) throw new Error(`Missing value for ${arg}`);
            dir = value;
          } else if (arg.startsWith('--dir=')) dir = arg.slice('--dir='.length);
          else throw new Error(`Unknown option ${arg}`);
        }
        const result = installFlowdocSkill({ dir, force });
        console.log(`Installed flowdoc skill to ${result.target}`);
        for (const file of result.files) console.log(`  ${file}`);
        return;
      }
      throw new Error(`Unknown skill command "${sub}". Use show, path, or install.`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
    return;
  }
  if (command === 'block') {
    const sub = args.shift();
    const rest = args;
    const json = rest.includes('--json');
    const flagValue = (flag: string): string | undefined => {
      const index = rest.indexOf(flag);
      if (index === -1) return undefined;
      const value = rest[index + 1];
      if (value === undefined) throw new Error(`Missing value for ${flag}`);
      return value;
    };
    try {
      if (!sub || sub === 'list') {
        const blocks = listRegistryBlocks();
        if (json) {
          console.log(JSON.stringify({ blocks }, null, 2));
        } else if (blocks.length === 0) {
          console.log('No blocks in the official registry.');
        } else {
          for (const block of blocks) console.log(`${block.name.padEnd(14)} ${block.version.padEnd(8)} ${block.status.padEnd(8)} ${block.description}`);
        }
        return;
      }
      if (sub === 'show') {
        const name = rest.find((arg) => !arg.startsWith('-'));
        if (!name) throw new Error('Usage: flowdoc block show <name> [--json]');
        const block = getRegistryBlock(name);
        if (json) {
          console.log(JSON.stringify(block, null, 2));
        } else {
          console.log(`${block.title} (${block.name}) v${block.version}`);
          console.log(`Status: ${block.status} · Trust: ${block.trust} · Targets: ${block.targets.join(', ')}`);
          console.log(block.description);
          if (block.attrs && Object.keys(block.attrs).length > 0) {
            console.log('Attributes:');
            for (const [key, attr] of Object.entries(block.attrs)) console.log(`  ${key} (${attr.type ?? 'string'}${attr.optional ? ', optional' : ''}) — ${attr.description ?? ''}`);
          }
          console.log(`Plugin: ${block.plugin}`);
          if (block.example) console.log(`Example: ${block.example}`);
        }
        return;
      }
      if (sub === 'add') {
        const out = flagValue('--out') ?? flagValue('-o');
        const positional = rest.filter((arg, index) => !arg.startsWith('-') && index === 0);
        const name = positional[0] ?? rest.find((arg, index) => !arg.startsWith('-') && rest[index - 1] !== '--out' && rest[index - 1] !== '-o');
        if (!name) throw new Error('Usage: flowdoc block add <name> [--out <dir>] [--force]');
        const result = addRegistryBlock(name, { out, force: rest.includes('--force') });
        console.log(`Added ${result.name} to ${result.target}`);
        for (const file of result.files) console.log(`  ${file}`);
        console.log(`Load with: --plugin ${result.plugin}`);
        return;
      }
      throw new Error(`Unknown block command "${sub}". Use list, show, or add.`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
    return;
  }
  if (command === 'init') {
    let target: string | undefined;
    let template: string | undefined;
    let force = false;
    let list = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--list') list = true;
      else if (arg === '--force') force = true;
      else if (arg === '--template' || arg === '-t') {
        template = args[++i];
        if (template === undefined) {
          console.error(`Missing value for ${arg}`);
          process.exitCode = 1;
          return;
        }
      } else if (arg.startsWith('-')) {
        console.error(`Unknown option ${arg}`);
        process.exitCode = 1;
        return;
      } else if (target === undefined) target = arg;
      else {
        console.error(`Unexpected argument ${arg}`);
        process.exitCode = 1;
        return;
      }
    }
    if (list) {
      for (const item of listTemplates()) console.log(`${item.name.padEnd(22)} ${item.description}`);
      return;
    }
    if (!template) {
      console.error(`Missing --template. Available templates: ${listTemplates().map((item) => item.name).join(', ')}`);
      process.exitCode = 1;
      return;
    }
    try {
      const result = initProject({ target: target ?? '.', template, force });
      console.log(`Created ${result.template} template in ${result.target}`);
      for (const file of result.files) console.log(`  ${file}`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
    return;
  }
  if (command === 'slides') {
    let input: string | undefined;
    let out: string | undefined;
    let formats: SlidesFormat[] = ['html'];
    let theme: string | undefined;
    let title: string | undefined;
    let allowRawHtml = false;
    let noScript = false;
    let json = false;
    const redact: string[] = [];
    let redactPlaceholder: string | undefined;
    let offline = false;
    let manifest = false;
    let assetRoot: string | undefined;
    let lang: string | undefined;
    let shiftHeadingLevelBy: number | undefined;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      const take = (): string => {
        const value = args[++i];
        if (value === undefined) throw new Error(`Missing value for ${arg}`);
        return value;
      };
      try {
        if (arg === '-o' || arg === '--out') out = take();
        else if (arg === '-f' || arg === '--format') formats = parseSlidesFormats(take());
        else if (arg === '--theme') theme = take();
        else if (arg === '--title') title = take();
        else if (arg === '--allow-raw-html') allowRawHtml = true;
        else if (arg === '--no-script') noScript = true;
        else if (arg === '--redact') redact.push(take());
        else if (arg === '--redact-placeholder') redactPlaceholder = take();
        else if (arg === '--offline') offline = true;
        else if (arg === '--manifest') manifest = true;
        else if (arg === '--asset-root') assetRoot = take();
        else if (arg === '--lang') lang = take();
        else if (arg === '--shift-heading-level-by') shiftHeadingLevelBy = parseShiftHeadingLevel(take());
        else if (arg.startsWith('--shift-heading-level-by=')) shiftHeadingLevelBy = parseShiftHeadingLevel(arg.slice('--shift-heading-level-by='.length));
        else if (arg === '--json') json = true;
        else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
        else if (input === undefined) input = arg;
        else throw new Error(`Unexpected argument ${arg}`);
      } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
        return;
      }
    }
    if (!input) {
      console.error('Missing Markdown input file.');
      process.exitCode = 1;
      return;
    }
    const result = await buildSlides({ input: resolve(input), out, theme, title, formats, allowRawHtml, noScript, redact, redactPlaceholder, offline, manifest, assetRoot, lang, shiftHeadingLevelBy });
    if (json) {
      console.log(JSON.stringify({ ok: true, slides: result.slides, outputs: result.outputs, ...(result.manifestPath ? { manifest: result.manifestPath } : {}) }, null, 2));
    } else {
      for (const output of result.outputs) console.log(`${output.format.toUpperCase()}: ${output.path}`);
      if (result.manifestPath) console.log(`Manifest: ${result.manifestPath}`);
    }
    return;
  }
  if (command === 'report') {
    let input: string | undefined;
    let out: string | undefined;
    let formats: ReportFormat[] = ['html'];
    let theme: string | undefined;
    let title: string | undefined;
    let allowRawHtml = false;
    let noScript = false;
    let manifest = false;
    let json = false;
    const redact: string[] = [];
    let redactPlaceholder: string | undefined;
    let offline = false;
    let assetRoot: string | undefined;
    let lang: string | undefined;
    let shiftHeadingLevelBy: number | undefined;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      const take = (): string => {
        const value = args[++i];
        if (value === undefined) throw new Error(`Missing value for ${arg}`);
        return value;
      };
      try {
        if (arg === '-o' || arg === '--out') out = take();
        else if (arg === '-f' || arg === '--format') formats = parseReportFormats(take());
        else if (arg === '--theme') theme = take();
        else if (arg === '--title') title = take();
        else if (arg === '--allow-raw-html') allowRawHtml = true;
        else if (arg === '--no-script') noScript = true;
        else if (arg === '--manifest') manifest = true;
        else if (arg === '--redact') redact.push(take());
        else if (arg === '--redact-placeholder') redactPlaceholder = take();
        else if (arg === '--offline') offline = true;
        else if (arg === '--asset-root') assetRoot = take();
        else if (arg === '--lang') lang = take();
        else if (arg === '--shift-heading-level-by') shiftHeadingLevelBy = parseShiftHeadingLevel(take());
        else if (arg.startsWith('--shift-heading-level-by=')) shiftHeadingLevelBy = parseShiftHeadingLevel(arg.slice('--shift-heading-level-by='.length));
        else if (arg === '--json') json = true;
        else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
        else if (input === undefined) input = arg;
        else throw new Error(`Unexpected argument ${arg}`);
      } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
        return;
      }
    }
    if (!input) {
      console.error('Missing Markdown input file.');
      process.exitCode = 1;
      return;
    }
    const result = await buildReport({ input: resolve(input), out, theme, title, formats, allowRawHtml, noScript, manifest, redact, redactPlaceholder, offline, assetRoot, lang, shiftHeadingLevelBy });
    if (json) {
      console.log(JSON.stringify({ ok: true, outputs: result.outputs, ...(result.manifestPath ? { manifest: result.manifestPath } : {}) }, null, 2));
    } else {
      for (const output of result.outputs) console.log(`${output.format.toUpperCase()}: ${output.path}`);
      if (result.manifestPath) console.log(`Manifest: ${result.manifestPath}`);
    }
    return;
  }
  if (command === 'check') {
    let input: string | undefined;
    let json = false;
    let allowRawHtml = false;
    let strict = false;
    let assetRoot: string | undefined;
    let shiftHeadingLevelBy: number | undefined;
    for (let argIndex = 0; argIndex < args.length; argIndex++) {
      const arg = args[argIndex];
      if (arg === '--json') json = true;
      else if (arg === '--strict') strict = true;
      else if (arg === '--allow-raw-html') allowRawHtml = true;
      else if (arg === '--shift-heading-level-by' || arg.startsWith('--shift-heading-level-by=')) {
        const rawValue = arg.startsWith('--shift-heading-level-by=') ? arg.slice('--shift-heading-level-by='.length) : args[++argIndex];
        if (rawValue === undefined) {
          console.error('Missing value for --shift-heading-level-by');
          process.exitCode = 1;
          return;
        }
        try {
          shiftHeadingLevelBy = parseShiftHeadingLevel(rawValue);
        } catch (error) {
          console.error(error instanceof Error ? error.message : String(error));
          process.exitCode = 1;
          return;
        }
      }
      else if (arg === '--asset-root') {
        const value = args[++argIndex];
        if (value === undefined) {
          console.error('Missing value for --asset-root');
          process.exitCode = 1;
          return;
        }
        assetRoot = value;
      }
      else if (arg.startsWith('-')) {
        console.error(`Unknown option ${arg}`);
        process.exitCode = 1;
        return;
      } else if (input === undefined) input = arg;
      else {
        console.error(`Unexpected argument ${arg}`);
        process.exitCode = 1;
        return;
      }
    }
    if (!input) {
      console.error('Missing input directory or Markdown file.');
      process.exitCode = 1;
      return;
    }
    const resolvedInput = resolve(input);
    if (existsSync(resolvedInput) && statSync(resolvedInput).isDirectory()) {
      try {
        await loadConfigPlugins(resolvedInput);
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
        return;
      }
    }
    const result = checkInput(resolvedInput, { allowRawHtml, assetRoot, strict, shiftHeadingLevelBy });
    if (json) {
      console.log(JSON.stringify(result, null, 2));
    } else if (result.diagnostics.length === 0) {
      console.log('No issues found.');
    } else {
      for (const diagnostic of result.diagnostics) {
        const position = diagnostic.line ? `:${diagnostic.line}${diagnostic.column ? `:${diagnostic.column}` : ''}` : '';
        console.log(`${diagnostic.file}${position} ${diagnostic.severity} ${diagnostic.code}: ${diagnostic.message}`);
        if (diagnostic.hint) console.log(`  hint: ${diagnostic.hint}`);
      }
    }
    if (!result.ok) process.exitCode = 1;
    return;
  }
  if (command !== 'build') {
    console.error(`Unknown command "${command}".\n\n${HELP}`);
    process.exitCode = 1;
    return;
  }
  let input: string | undefined;
  let out = 'dist';
  let formats: Array<'web' | 'pdf' | 'docx'> = ['web', 'pdf', 'docx'];
  let title: string | undefined;
  let fileName: string | undefined;
  let theme: string | undefined;
  let headingNumbers: boolean | undefined;
  let playground: boolean | undefined;
  let allowRawHtml: boolean | undefined;
  let offline: boolean | undefined;
  let lang: string | undefined;
  let shiftHeadingLevelBy: number | undefined;
  let manifest = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const take = (): string => {
      const value = args[++i];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      return value;
    };
    try {
      if (arg === '-o' || arg === '--out') out = take();
      else if (arg === '-f' || arg === '--format') formats = parseFormats(take());
      else if (arg === '--title') title = take();
      else if (arg === '--name' || arg === '--fileName') fileName = take();
      else if (arg === '--theme') theme = take();
      else if (arg === '--heading-numbers') headingNumbers = true;
      else if (arg === '--playground') playground = true;
      else if (arg === '--allow-raw-html') allowRawHtml = true;
      else if (arg === '--offline') offline = true;
      else if (arg === '--lang') lang = take();
      else if (arg === '--shift-heading-level-by') shiftHeadingLevelBy = parseShiftHeadingLevel(take());
      else if (arg.startsWith('--shift-heading-level-by=')) shiftHeadingLevelBy = parseShiftHeadingLevel(arg.slice('--shift-heading-level-by='.length));
      else if (arg === '--manifest') manifest = true;
      else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}`);
      else if (input === undefined) input = arg;
      else throw new Error(`Unexpected argument ${arg}`);
    } catch (error) {
      console.error((error as Error).message);
      process.exitCode = 1;
      return;
    }
  }
  if (!input) {
    console.error('Missing input directory.');
    process.exitCode = 1;
    return;
  }
  const result = await buildProject({ input: resolve(input), out: resolve(out), formats, title, fileName, theme, headingNumbers, playground, allowRawHtml, offline, lang, shiftHeadingLevelBy, manifest });
  if (result.pages.length > 0) console.log(`Web: ${result.pages.length} page(s) written to ${resolve(out)}`);
  if (result.pdf) console.log(`PDF: ${result.pdf}`);
  if (result.docx) console.log(`DOCX: ${result.docx}`);
  if (result.manifest) console.log(`Manifest: ${result.manifest}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
