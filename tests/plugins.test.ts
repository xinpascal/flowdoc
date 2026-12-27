import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { getBlockPlugin, registerBlockPlugin, unregisterBlockPlugin } from '../src/extensions.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { loadBlockPlugins } from '../src/plugins.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-plugins-'));
const cleanup = (): void => {
  for (const name of ['demo-callout', 'loaded-plugin']) unregisterBlockPlugin(name);
};
afterEach(cleanup);
afterAll(() => {
  cleanup();
  rmSync(root, { recursive: true, force: true });
});

function registerCallout(): void {
  registerBlockPlugin({
    name: 'demo-callout',
    label: 'Callout',
    renderHtml: ({ attrs, childrenHtml, escapeHtml }) =>
      `<aside class="demo-callout" data-tone="${escapeHtml(attrs.tone ?? 'info')}"><strong>${escapeHtml(attrs.title ?? 'Callout')}</strong>${childrenHtml}</aside>`,
  });
}

describe('custom block plugins', () => {
  it('registers validation rules for plugin definitions', () => {
    expect(() => registerBlockPlugin({ name: 'note', renderHtml: () => '' })).toThrow(/conflicts with a built-in block/);
    expect(() => registerBlockPlugin({ name: 'Bad Name!', renderHtml: () => '' })).toThrow(/must start with a letter/);
    expect(() => registerBlockPlugin({ name: 'ok-name', renderHtml: 'nope' as unknown as () => string })).toThrow(/must define renderHtml/);
  });

  it('parses custom ::: containers with attributes and renders plugin HTML', () => {
    registerCallout();
    expect(getBlockPlugin('demo-callout')).toBeDefined();
    const source = ':::demo-callout tone="warn" title="Heads up"\nThis has **markdown**.\n:::\n\n:::demo-callout\nPlain.\n:::\n';
    const doc = parseDocFile(join(root, 'doc.md'), source, 'doc', 'doc.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<aside class="demo-callout" data-tone="warn"><strong>Heads up</strong><p>This has <strong>markdown</strong>.</p></aside>');
    expect(html).toContain('<aside class="demo-callout" data-tone="info"><strong>Callout</strong><p>Plain.</p></aside>');
  });

  it('falls back to rendered children when a plugin is not registered at render time', () => {
    registerCallout();
    const source = ':::demo-callout title="Fallback"\nChild **content**.\n:::\n';
    const doc = parseDocFile(join(root, 'fallback.md'), source, 'fallback', 'fallback.html');
    unregisterBlockPlugin('demo-callout');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<div class="plugin-block plugin-demo-callout"><p>Child <strong>content</strong>.</p></div>');
  });

  it('validates links and blocks inside plugin containers with check', () => {
    registerCallout();
    const file = join(root, 'check.md');
    writeFileSync(file, '---\ntitle: Check\n---\n\n:::demo-callout title="Links"\n[broken](./missing.md)\n:::\n');
    const result = checkInput(file);
    expect(result.diagnostics.some((diagnostic) => diagnostic.code === 'BROKEN_LINK')).toBe(true);
  });

  it('loads plugin modules from disk', async () => {
    const file = join(root, 'plugin.mjs');
    writeFileSync(
      file,
      `export default { name: 'loaded-plugin', label: 'Loaded', renderHtml: ({ childrenHtml, escapeHtml, attrs }) => '<section data-v="' + escapeHtml(attrs.version ?? '1') + '">' + childrenHtml + '</section>' };\n`
    );
    const loaded = await loadBlockPlugins([file]);
    expect(loaded[0].plugins).toEqual(['loaded-plugin']);
    expect(getBlockPlugin('loaded-plugin')).toBeDefined();

    const bad = join(root, 'bad.mjs');
    writeFileSync(bad, 'export default 42;\n');
    await expect(loadBlockPlugins([bad])).rejects.toThrow(/invalid plugin entry/);
  });
});
