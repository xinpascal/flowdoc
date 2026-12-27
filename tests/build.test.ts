import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildProject } from '../src/build.js';

const out = mkdtempSync(join(tmpdir(), 'flowdoc-test-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('buildProject web output', () => {
  it('writes the static site and assets from the fixture content', async () => {
    const result = await buildProject({ input: 'fixtures/content', out, formats: ['web'] });
    expect(result.pages).toHaveLength(10);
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
    const reporting = readFileSync(join(out, 'guide', 'agent-reporting.html'), 'utf8');
    expect(reporting).toContain('class="report-status"');
    expect(reporting).toContain('class="report-summary"');
    expect(reporting).toContain('class="report-metrics-grid"');
    expect(reporting).toContain('class="report-actions"');
    expect(reporting).toContain('class="report-decision"');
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
});
