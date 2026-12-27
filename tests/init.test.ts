import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { initProject, listTemplates } from '../src/init.js';
import { buildReport } from '../src/report.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-init-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('flowdoc init', () => {
  it('lists and copies report templates', () => {
    const templates = listTemplates();
    expect(templates.map((template) => template.name)).toEqual([
      'code-review-report',
      'decision-memo',
      'experiment-report',
      'incident-postmortem',
      'research-report',
      'status-report',
    ]);
    const target = join(root, 'report');
    const result = initProject({ target, template: 'status-report' });
    expect(result.target).toBe(target);
    expect(existsSync(join(target, 'report.md'))).toBe(true);
    const content = readFileSync(join(target, 'report.md'), 'utf8');
    expect(content).toContain(':::status');
    expect(content).toContain(':::summary');
    expect(content).toContain(':::metrics');
    expect(content).toContain(':::actions');
    expect(content).toContain(':::decision');
  });

  it('scaffolds the experiment report template with sample data and README', () => {
    const target = join(root, 'experiment');
    const result = initProject({ target, template: 'experiment-report' });
    expect(result.files).toEqual(expect.arrayContaining([join(target, 'report.md'), join(target, 'README.md'), join(target, 'results.csv')]));
    const content = readFileSync(join(target, 'report.md'), 'utf8');
    expect(content).toContain(':::chart type="bar"');
    expect(content).toContain(':::table id="results"');
    expect(content).toContain('[@tab:results]');
    expect(readFileSync(join(target, 'results.csv'), 'utf8')).toContain('Control');
  });

  it('rejects unknown templates and existing files unless forced', () => {
    const target = join(root, 'existing');
    initProject({ target, template: 'decision-memo' });
    expect(() => initProject({ target, template: 'decision-memo' })).toThrow(/already exists/);
    expect(() => initProject({ target, template: 'decision-memo', force: true })).not.toThrow();
    expect(() => initProject({ target, template: 'not-a-template' })).toThrow(/Unknown template/);
  });

  it('scaffolds every template so it passes check and renders HTML', async () => {
    for (const template of listTemplates()) {
      const target = join(root, `render-${template.name}`);
      initProject({ target, template: template.name });
      const report = join(target, 'report.md');
      expect(checkInput(report).diagnostics, template.name).toEqual([]);
      const rendered = await buildReport({ input: report, out: join(root, `out-${template.name}`, 'report.html') });
      expect(readFileSync(rendered.output, 'utf8')).toContain('<!doctype html>');
    }
  });
});
