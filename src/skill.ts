import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_DIR = fileURLToPath(new URL('../skills/flowdoc', import.meta.url));

export function getFlowdocSkillDirectory(): string {
  return SKILL_DIR;
}

export function listFlowdocSkillFiles(directory = SKILL_DIR): string[] {
  const files: string[] = [];
  const visit = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) files.push(relative(directory, path).replace(/\\/g, '/'));
    }
  };
  if (existsSync(directory)) visit(directory);
  return files.sort((a, b) => (a === 'SKILL.md' ? -1 : b === 'SKILL.md' ? 1 : a.localeCompare(b)));
}

export function readFlowdocSkill(): string {
  return readFileSync(join(SKILL_DIR, 'SKILL.md'), 'utf8');
}

export interface InstallSkillOptions {
  dir?: string;
  force?: boolean;
}

export interface InstallSkillResult {
  target: string;
  files: string[];
}

export function installFlowdocSkill(options: InstallSkillOptions = {}): InstallSkillResult {
  const target = resolve(options.dir ?? join('.claude', 'skills', 'flowdoc'));
  if (existsSync(target)) {
    if (!options.force) throw new Error(`${target} already exists. Use --force to overwrite.`);
    if (!statSync(target).isDirectory()) throw new Error(`${target} exists and is not a directory.`);
    rmSync(target, { recursive: true, force: true });
  }
  mkdirSync(dirname(target), { recursive: true });
  cpSync(SKILL_DIR, target, { recursive: true });
  return { target, files: listFlowdocSkillFiles(target) };
}
