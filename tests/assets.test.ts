import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { buildReport } from '../src/report.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-assets-'));
const project = join(root, 'project');
const reports = join(project, 'reports');
mkdirSync(reports, { recursive: true });
writeFileSync(join(root, 'outside.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
writeFileSync(join(project, 'shared.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
writeFileSync(join(reports, 'local.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('asset root restriction', () => {
  it('allows local assets inside the report directory', async () => {
    const input = join(reports, 'inside.md');
    writeFileSync(input, '---\ntitle: Inside\n---\n\n![Local](./local.svg)\n');
    expect(checkInput(input).diagnostics).toEqual([]);
    const result = await buildReport({ input, out: join(root, 'inside-out', 'report.html') });
    expect(readFileSync(result.output, 'utf8')).toContain('data:image/svg+xml;base64,');
  });

  it('blocks assets outside the default asset root unless assetRoot is widened', async () => {
    const input = join(reports, 'outside.md');
    writeFileSync(input, '---\ntitle: Outside\nlogo: ../shared.svg\n---\n\n![Outside](../shared.svg)\n');
    const checked = checkInput(input);
    expect(checked.diagnostics.some((diagnostic) => diagnostic.code === 'MISSING_IMAGE')).toBe(true);

    const blocked = await buildReport({ input, out: join(root, 'blocked-out', 'report.html') });
    const blockedHtml = readFileSync(blocked.output, 'utf8');
    expect(blockedHtml).not.toContain('data:image/svg+xml;base64,');
    expect(blockedHtml).not.toContain('../shared.svg');
    expect(blockedHtml).not.toContain('../shared.svg');

    const widenedRoot = join(root, 'project');
    const widenedCheck = checkInput(input, { assetRoot: widenedRoot });
    expect(widenedCheck.diagnostics.some((diagnostic) => diagnostic.code === 'MISSING_IMAGE')).toBe(false);
    const allowed = await buildReport({ input, out: join(root, 'allowed-out', 'report.html'), assetRoot: widenedRoot });
    const allowedHtml = readFileSync(allowed.output, 'utf8');
    expect(allowedHtml).toContain('data:image/svg+xml;base64,');
  });

  it('rejects data sources outside the asset root', () => {
    writeFileSync(join(root, 'outside.csv'), 'x,y\nA,1\n');
    const input = join(reports, 'chart.md');
    writeFileSync(input, ':::chart type="bar" src="../../outside.csv"\n:::\n');
    expect(checkInput(input).diagnostics.some((diagnostic) => diagnostic.code === 'MISSING_DATA')).toBe(true);
    expect(checkInput(input, { assetRoot: root }).diagnostics).toEqual([]);
  });
});
