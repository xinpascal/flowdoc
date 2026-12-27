import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
const REGISTRY_PATH = join(PACKAGE_ROOT, 'registry', 'index.json');

export interface RegistryBlockAttribute {
  type?: string;
  optional?: boolean;
  default?: unknown;
  description?: string;
}

export interface RegistryBlock {
  name: string;
  title: string;
  version: string;
  category: string;
  description: string;
  status: string;
  trust: string;
  targets: string[];
  attrs?: Record<string, RegistryBlockAttribute>;
  files: string[];
  plugin: string;
  example?: string;
}

interface RegistryIndex {
  version: number;
  blocks: RegistryBlock[];
}

let cachedRegistry: RegistryBlock[] | undefined;

export function listRegistryBlocks(): RegistryBlock[] {
  if (!cachedRegistry) {
    if (!existsSync(REGISTRY_PATH)) return [];
    const parsed = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as RegistryIndex;
    cachedRegistry = Array.isArray(parsed.blocks) ? [...parsed.blocks].sort((a, b) => a.name.localeCompare(b.name)) : [];
  }
  return cachedRegistry.map((block) => ({ ...block, files: [...block.files], targets: [...block.targets], attrs: block.attrs ? { ...block.attrs } : undefined }));
}

export function getRegistryBlock(name: string): RegistryBlock {
  const normalized = name.trim().toLowerCase();
  const block = listRegistryBlocks().find((item) => item.name.toLowerCase() === normalized);
  if (!block) {
    throw new Error(`Unknown block "${name}". Available blocks: ${listRegistryBlocks().map((item) => item.name).join(', ') || '(none)'}`);
  }
  return block;
}

export interface AddBlockOptions {
  out?: string;
  force?: boolean;
}

export interface AddBlockResult {
  name: string;
  block: RegistryBlock;
  target: string;
  files: string[];
  plugin: string;
}

function validateBlockFiles(block: RegistryBlock): void {
  const prefix = `blocks/${block.name}/`;
  for (const file of block.files) {
    const normalized = file.replace(/\\/g, '/');
    if (!normalized.startsWith(prefix) || normalized.includes('..')) {
      throw new Error(`Registry block "${block.name}" references an invalid file: ${file}`);
    }
  }
  if (!block.files.includes(block.plugin)) {
    throw new Error(`Registry block "${block.name}" plugin file is not listed in files.`);
  }
}

export function addRegistryBlock(name: string, options: AddBlockOptions = {}): AddBlockResult {
  const block = getRegistryBlock(name);
  validateBlockFiles(block);
  const target = resolve(options.out ?? join('blocks', block.name));
  if (existsSync(target)) {
    if (!options.force) throw new Error(`${target} already exists. Use --force to overwrite.`);
    if (!statSync(target).isDirectory()) throw new Error(`${target} exists and is not a directory.`);
  }
  mkdirSync(target, { recursive: true });
  const prefix = `blocks/${block.name}/`;
  const copied: string[] = [];
  for (const file of block.files) {
    const source = join(PACKAGE_ROOT, file);
    if (!existsSync(source)) throw new Error(`Registry file missing: ${file}`);
    const rel = file.replace(/\\/g, '/').slice(prefix.length);
    const destination = join(target, rel);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, readFileSync(source));
    copied.push(destination);
  }
  const plugin = join(target, block.plugin.replace(/\\/g, '/').slice(prefix.length));
  return { name: block.name, block, target, files: copied, plugin };
}
