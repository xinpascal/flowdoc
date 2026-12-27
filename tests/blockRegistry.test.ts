import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { addRegistryBlock, getRegistryBlock, listRegistryBlocks } from '../src/blockRegistry.js';
import { checkInput } from '../src/check.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { loadBlockPlugins } from '../src/plugins.js';
import { buildReport } from '../src/report.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-registry-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('official block registry', () => {
  it('lists and shows registry blocks', () => {
    const blocks = listRegistryBlocks();
    expect(blocks.map((block) => block.name)).toContain('timeline');
    const timeline = getRegistryBlock('timeline');
    expect(timeline).toMatchObject({ trust: 'official', status: 'pilot' });
    expect(timeline.files).toContain('blocks/timeline/block.mjs');
    expect(() => getRegistryBlock('missing')).toThrow(/Unknown block/);
  });

  it('copies a block into a project and refuses overwrite without force', () => {
    const target = join(root, 'blocks', 'timeline');
    const result = addRegistryBlock('timeline', { out: target });
    expect(result.target).toBe(target);
    expect(result.files.every((file) => existsSync(file))).toBe(true);
    expect(result.plugin).toBe(join(target, 'block.mjs'));
    expect(readFileSync(join(target, 'README.md'), 'utf8')).toContain('Timeline block');
    expect(() => addRegistryBlock('timeline', { out: target })).toThrow(/already exists/);
    expect(() => addRegistryBlock('timeline', { out: target, force: true })).not.toThrow();
  });

  it('renders the timeline plugin in HTML and validates its example report', async () => {
    await loadBlockPlugins([join('blocks', 'timeline', 'block.mjs')]);
    const source = ':::timeline title="Events"\n- 09:00 — Detection\n- 09:12 — Triage\n:::\n';
    const html = renderMarkdownHtml(parseDocFile(join(root, 'doc.md'), source, 'doc', 'doc.html'));
    expect(html).toContain('class="fd-timeline"');
    expect(html).toContain('09:00');
    expect(html).toContain('Detection');
    const example = join('blocks', 'timeline', 'example.md');
    expect(checkInput(example).diagnostics).toEqual([]);
    const output = await buildReport({ input: example, out: join(root, 'timeline.html') });
    expect(readFileSync(output.output, 'utf8')).toContain('fd-timeline');
  });
});
