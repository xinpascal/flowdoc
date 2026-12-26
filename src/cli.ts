#!/usr/bin/env node
import { resolve } from 'node:path';
import { buildProject } from './build.js';

const HELP = `docs-cli — convert a Markdown docs directory to a static site, PDF, and DOCX

Usage:
  docs-cli build <input> [options]

Options:
  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: web,pdf,docx)
  --title <title>        Site/document title (default: docs.config.json title or input folder name)
  --name <name>          Base name for PDF/DOCX files (default: docs)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --heading-numbers      Number headings automatically (also docs.config.json "headingNumbers": true)
  --playground           Generate a static Mermaid playground page (web output)
  -h, --help             Show this help

Input layout:
  <input>/docs/**/*.md    Documentation pages (or <input>/**/*.md when there is no docs/ folder)
  <input>/pages/index.md  Optional home page
  <input>/docs.config.json Optional { "title": "...", "theme": "nord", "headingNumbers": true }
  Markdown front matter: title, description, order
  Unnumbered heading: append <!-- no-number --> or {#no-number} to a heading (subheadings inherit it)
`;

function parseFormats(value: string): Array<'web' | 'pdf' | 'docx'> {
  const allowed = new Set(['web', 'pdf', 'docx']);
  const list = value.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  for (const item of list) {
    if (!allowed.has(item)) throw new Error(`Unknown format "${item}". Use web, pdf, and/or docx.`);
  }
  if (list.length === 0) throw new Error('At least one format is required.');
  return list as Array<'web' | 'pdf' | 'docx'>;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    console.log(HELP);
    return;
  }
  const command = args.shift()!;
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
  const result = await buildProject({ input: resolve(input), out: resolve(out), formats, title, fileName, theme, headingNumbers, playground });
  if (result.pages.length > 0) console.log(`Web: ${result.pages.length} page(s) written to ${resolve(out)}`);
  if (result.pdf) console.log(`PDF: ${result.pdf}`);
  if (result.docx) console.log(`DOCX: ${result.docx}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
