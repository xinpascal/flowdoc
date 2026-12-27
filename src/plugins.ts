import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerBlockPlugin, type BlockPlugin } from './extensions.js';

export interface LoadedPluginResult {
  path: string;
  plugins: string[];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function loadBlockPlugins(paths: string[]): Promise<LoadedPluginResult[]> {
  const results: LoadedPluginResult[] = [];
  for (const path of paths) {
    const absolute = resolve(path);
    let module: unknown;
    try {
      module = await import(pathToFileURL(absolute).href);
    } catch (error) {
      throw new Error(`Failed to load plugin "${path}": ${errorMessage(error)}`);
    }
    const record = module as { default?: unknown; plugins?: unknown; blocks?: unknown };
    const exported = record.default ?? record.plugins ?? record.blocks;
    const list = Array.isArray(exported) ? exported : exported ? [exported] : [];
    if (list.length === 0) {
      throw new Error(`Plugin "${path}" must export a plugin object or an array of plugins as its default export.`);
    }
    const registered: string[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') {
        throw new Error(`Plugin "${path}" contains an invalid plugin entry.`);
      }
      const plugin = item as BlockPlugin;
      try {
        registerBlockPlugin(plugin);
      } catch (error) {
        throw new Error(`Plugin "${path}": ${errorMessage(error)}`);
      }
      registered.push(plugin.name.trim().toLowerCase());
    }
    results.push({ path: absolute, plugins: registered });
  }
  return results;
}
