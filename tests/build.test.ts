import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildProject } from '../src/build.js';

const out = mkdtempSync(join(tmpdir(), 'flowdoc-test-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('buildProject web output', () => {
  it('writes the static site and assets from the fixture content', async () => {
    const result = await buildProject({ input: 'fixtures/content', out, formats: ['web'] });
    expect(result.pages).toHaveLength(21);
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('<title>Introduction · flowdoc</title>');
    expect(readFileSync(join(out, 'mermaid', 'support.html'), 'utf8')).toContain('class="pele pele-flowchart"');
    expect(readFileSync(join(out, 'guide/getting-started.html'), 'utf8')).toContain('<title>Getting started · flowdoc</title>');
    const syntax = readFileSync(join(out, 'markdown', 'syntax.html'), 'utf8');
    expect(syntax).toContain('class="math math-inline"');
    expect(syntax).toContain('src="../images/markdown-sample.svg"');
    const extensions = readFileSync(join(out, 'markdown', 'extensions.html'), 'utf8');
    expect(extensions).toContain('class="badge"');
    expect(extensions).toContain('class="admonition');
    expect(extensions).toContain('data-tabs');
    expect(extensions).toContain('class="markdown-toc"');
    const reporting = readFileSync(join(out, 'agents', 'agent-reporting.html'), 'utf8');
    expect(reporting).toContain('The overall idea');
    expect(reporting).toContain('href="../blocks/report-blocks.html"');
    expect(reporting).toContain('href="./agent-integration.html"');
    expect(existsSync(join(out, 'blocks', 'sdk.html'))).toBe(true);
    expect(existsSync(join(out, 'blocks', 'solution-packs.html'))).toBe(true);
    const gallery = readFileSync(join(out, 'blocks', 'gallery.html'), 'utf8');
    expect(gallery).toContain('class="fd-timeline"');
    expect(gallery).not.toContain('plugin-block');
    const reportBlocks = readFileSync(join(out, 'blocks', 'report-blocks.html'), 'utf8');
    expect(reportBlocks).toContain('class="report-status"');
    expect(reportBlocks).toContain('class="report-summary"');
    expect(reportBlocks).toContain('class="report-metrics-grid"');
    expect(reportBlocks).toContain('class="report-actions"');
    expect(reportBlocks).toContain('class="report-decision"');
    const home = readFileSync(join(out, 'index.html'), 'utf8');
    expect(home).toContain('href="./agents/overview.html"');
    expect(home).toContain('href="./agents/agent-reporting.html"');
    expect(readFileSync(join(out, 'agents', 'simple-web-app-loop.html'), 'utf8')).toContain('Feature');
    const scenarios = readFileSync(join(out, 'agents', 'ai-native-scenarios.html'), 'utf8');
    expect(scenarios).toContain('class="gallery"');
    const galleryCards = scenarios.match(/class="gallery-card"/g) ?? [];
    expect(galleryCards).toHaveLength(6);
    expect(scenarios).not.toContain('flowdoc-self-loop.svg');
    expect(scenarios).not.toContain('simple-web-app-loop.svg');
    const overview = readFileSync(join(out, 'agents', 'overview.html'), 'utf8');
    expect(overview).not.toContain('class="gallery"');
    expect(home).toContain('>Agents<');
    const sectionOrder = ['>Guide<', '>Markdown<', '>Mermaid<', '>Blocks<', '>Agents<'].map((label) => home.indexOf(label));
    expect(sectionOrder.every((position) => position >= 0)).toBe(true);
    expect([...sectionOrder].sort((a, b) => a - b)).toEqual(sectionOrder);
    const mermaid = readFileSync(join(out, 'mermaid', 'support.html'), 'utf8');
    expect(mermaid.match(/class="diagram"/g)?.length).toBe(32);
    const llms = readFileSync(join(out, 'llms.txt'), 'utf8');
    expect(llms).toContain('# flowdoc');
    expect(llms).toContain('[Configuration](./guide/configuration.html)');
    expect(llms).toContain('[CLI options](./guide/configuration.html#cli-options)');
    const llmsFull = readFileSync(join(out, 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('# Configuration');
    expect(llmsFull).toContain('flowdoc build <input>');
    expect(readFileSync(join(out, 'assets/site.css'), 'utf8')).toContain('--pele-border');
    expect(readdirSync(out)).not.toContain('docs.config.json');
    expect(existsSync(join(out, 'playground.html'))).toBe(false);
  });

  it('writes a playground page, assets, and diagram links when enabled', async () => {
    const playgroundOut = mkdtempSync(join(tmpdir(), 'flowdoc-playground-'));
    try {
      await buildProject({ input: 'fixtures/content', out: playgroundOut, formats: ['web'], playground: true });
      expect(existsSync(join(playgroundOut, 'playground.html'))).toBe(true);
      expect(existsSync(join(playgroundOut, 'assets', 'pele.global.js'))).toBe(true);
      expect(existsSync(join(playgroundOut, 'assets', 'playground.js'))).toBe(true);
      expect(existsSync(join(playgroundOut, 'assets', 'playground.css'))).toBe(true);
      const playground = readFileSync(join(playgroundOut, 'playground.html'), 'utf8');
      expect(playground).toContain('id="playground-samples"');
      expect(playground).toContain('id="playground-source"');
      expect(playground).toContain('assets/pele.global.js');
      expect(playground).toContain('assets/playground.js');
      expect(playground).toContain('Kanban board');
      const guide = readFileSync(join(playgroundOut, 'guide', 'getting-started.html'), 'utf8');
      expect(guide).toContain('href="../playground.html?sample=');
      expect(guide).toContain('Open in Playground');
      expect(guide).toContain('>Playground</a>');
      const mermaid = readFileSync(join(playgroundOut, 'mermaid', 'support.html'), 'utf8');
      expect(mermaid).toContain('href="../playground.html?sample=');
    } finally {
      rmSync(playgroundOut, { recursive: true, force: true });
    }
  });

  it('writes a deterministic build manifest with input and output hashes', async () => {
    const dirA = mkdtempSync(join(tmpdir(), 'flowdoc-manifest-a-'));
    const dirB = mkdtempSync(join(tmpdir(), 'flowdoc-manifest-b-'));
    try {
      const result = await buildProject({ input: 'fixtures/content', out: dirA, formats: ['web'], manifest: true });
      expect(result.manifest).toBe(join(dirA, 'manifest.json'));
      const manifest = JSON.parse(readFileSync(result.manifest!, 'utf8')) as {
        tool: string;
        version: string;
        input: { path: string; files: Array<{ path: string; bytes: number; sha256: string }> };
        options: { title: string; theme: string; formats: string[]; fileName: string; headingNumbers: boolean; playground: boolean; allowRawHtml: boolean };
        outputs: Array<{ path: string; bytes: number; sha256: string }>;
      };
      expect(manifest.tool).toBe('flowdoc');
      expect(manifest.input.path).toBe('content');
      const inputIndex = manifest.input.files.find((file) => file.path === 'docs/guide/getting-started.md');
      expect(inputIndex).toBeDefined();
      expect(inputIndex!.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(manifest.options).toMatchObject({ title: 'flowdoc', theme: 'flexoki', formats: ['web'], fileName: 'docs', headingNumbers: false, playground: false, allowRawHtml: false });
      const outputIndex = manifest.outputs.find((file) => file.path === 'index.html');
      expect(outputIndex).toBeDefined();
      expect(outputIndex!.bytes).toBe(readFileSync(join(dirA, 'index.html')).length);
      expect(manifest.outputs.some((file) => file.path === 'manifest.json')).toBe(false);
      expect(manifest.outputs.some((file) => file.path === 'llms.txt')).toBe(true);

      await buildProject({ input: 'fixtures/content', out: dirB, formats: ['web'], manifest: true });
      expect(readFileSync(join(dirB, 'manifest.json'), 'utf8')).toBe(readFileSync(result.manifest!, 'utf8'));
    } finally {
      rmSync(dirA, { recursive: true, force: true });
      rmSync(dirB, { recursive: true, force: true });
    }
  });

  it('supports offline mode for site builds and records it in the manifest', async () => {
    const inputDir = mkdtempSync(join(tmpdir(), 'flowdoc-offline-site-'));
    const out = mkdtempSync(join(tmpdir(), 'flowdoc-offline-out-'));
    try {
      mkdirSync(join(inputDir, 'docs'), { recursive: true });
      writeFileSync(join(inputDir, 'docs', 'index.md'), '# Offline\n\n![Remote](https://example.com/image.png)\n');
      const result = await buildProject({ input: inputDir, out, formats: ['web'], offline: true, manifest: true });
      const html = readFileSync(join(out, 'index.html'), 'utf8');
      expect(html).not.toContain('https://example.com/image.png');
      expect(html).toContain('Remote');
      const manifest = JSON.parse(readFileSync(result.manifest!, 'utf8'));
      expect(manifest.options.offline).toBe(true);
    } finally {
      rmSync(inputDir, { recursive: true, force: true });
      rmSync(out, { recursive: true, force: true });
    }
  });

  it('reads the site language from docs.config.json', async () => {
    const inputDir = mkdtempSync(join(tmpdir(), 'flowdoc-lang-site-'));
    const out = mkdtempSync(join(tmpdir(), 'flowdoc-lang-out-'));
    try {
      mkdirSync(join(inputDir, 'docs'), { recursive: true });
      writeFileSync(join(inputDir, 'docs.config.json'), JSON.stringify({ title: '站点', lang: 'zh-CN' }));
      writeFileSync(join(inputDir, 'docs', 'index.md'), '# 首页\n\n内容\n');
      const result = await buildProject({ input: inputDir, out, formats: ['web'], manifest: true });
      expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('<html lang="zh-CN"');
      const manifest = JSON.parse(readFileSync(result.manifest!, 'utf8'));
      expect(manifest.options.lang).toBe('zh-CN');
    } finally {
      rmSync(inputDir, { recursive: true, force: true });
      rmSync(out, { recursive: true, force: true });
    }
  });
});
