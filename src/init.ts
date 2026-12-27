import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATES_DIR = fileURLToPath(new URL('../templates', import.meta.url));

const DESCRIPTIONS: Record<string, string> = {
  'status-report': 'Progress, metrics, risks, decisions, and next actions',
  'decision-memo': 'Options, trade-offs, recommendation, and decision required',
  'research-report': 'Research question, findings, evidence, and follow-up',
  'code-review-report': 'Change summary, findings, verification, and required fixes',
  'incident-postmortem': 'Timeline, impact, root cause, and follow-up actions',
  'experiment-report': 'Hypothesis, method, results with chart/table, and rollout decision',
};

export interface TemplateInfo {
  name: string;
  description: string;
}

export function listTemplates(): TemplateInfo[] {
  if (!existsSync(TEMPLATES_DIR)) return [];
  return readdirSync(TEMPLATES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({ name, description: DESCRIPTIONS[name] ?? `Template ${name}` }));
}

export interface TemplateFile {
  path: string;
  content: string;
}

export interface TemplateDetails extends TemplateInfo {
  files: TemplateFile[];
}

export function getTemplate(name: string): TemplateDetails {
  const template = listTemplates().find((item) => item.name === name);
  if (!template) {
    throw new Error(`Unknown template "${name}". Available templates: ${listTemplates().map((item) => item.name).join(', ')}`);
  }
  const dir = join(TEMPLATES_DIR, template.name);
  const files = readdirSync(dir)
    .filter((file) => statSync(join(dir, file)).isFile())
    .sort((a, b) => a.localeCompare(b))
    .map((file) => ({ path: file, content: readFileSync(join(dir, file), 'utf8') }));
  return { ...template, files };
}

export interface InitOptions {
  target: string;
  template: string;
  force?: boolean;
}

export interface InitResult {
  target: string;
  template: string;
  files: string[];
}

export function initProject(options: InitOptions): InitResult {
  const templates = listTemplates();
  if (!templates.some((template) => template.name === options.template)) {
    throw new Error(`Unknown template "${options.template}". Available templates: ${templates.map((template) => template.name).join(', ')}`);
  }
  const source = join(TEMPLATES_DIR, options.template);
  const target = resolve(options.target);
  const reportPath = join(target, 'report.md');
  if (existsSync(reportPath) && !options.force) {
    throw new Error(`report.md already exists in ${target}. Use --force to overwrite.`);
  }
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true, force: true });
  const files = readdirSync(source)
    .filter((name) => statSync(join(source, name)).isFile())
    .map((name) => join(target, name));
  return { target, template: options.template, files };
}
