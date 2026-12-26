import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildProject } from '../src/build.js';

const out = mkdtempSync(join(tmpdir(), 'docs-cli-test-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('buildProject web output', () => {
  it('writes the static site and assets from the fixture content', async () => {
    const result = await buildProject({ input: 'fixtures/content', out, formats: ['web'] });
    expect(result.pages).toHaveLength(6);
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('<title>Introduction · Demo Docs</title>');
    expect(readFileSync(join(out, 'api.html'), 'utf8')).toContain('class="pele pele-flowchart"');
    expect(readFileSync(join(out, 'guide/getting-started.html'), 'utf8')).toContain('<title>Getting started · Demo Docs</title>');
    const syntax = readFileSync(join(out, 'markdown-syntax.html'), 'utf8');
    expect(syntax).toContain('class="math math-inline"');
    expect(syntax).toContain('src="./images/markdown-sample.svg"');
    const mermaid = readFileSync(join(out, 'mermaid-examples.html'), 'utf8');
    expect(mermaid.match(/class="diagram"/g)?.length).toBe(32);
    expect(readFileSync(join(out, 'assets/site.css'), 'utf8')).toContain('--pele-border');
    expect(readdirSync(out)).not.toContain('docs.config.json');
  });
});
