import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderChartSvg } from '../src/chart.js';
import { checkInput } from '../src/check.js';
import { parseDataTable } from '../src/dataTable.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';

const table = parseDataTable('metric,score\nAlpha,12\nBeta,30\nGamma,18\n', '.csv').table!;

describe('chart renderer', () => {
  it('renders bar, line, and pie SVG charts', () => {
    const bar = renderChartSvg(table, { type: 'bar' });
    expect(bar.error).toBeUndefined();
    expect(bar.svg).toContain('<svg');
    expect(bar.svg).toContain('aria-label="bar chart"');
    expect(bar.svg).toContain('<rect');
    expect(bar.svg).toContain('Alpha');

    const line = renderChartSvg(table, { type: 'line' });
    expect(line.error).toBeUndefined();
    expect(line.svg).toContain('<polyline');
    expect(line.svg).toContain('<circle');

    const pie = renderChartSvg(table, { type: 'pie' });
    expect(pie.error).toBeUndefined();
    expect(pie.svg).toContain('<path');
    expect(pie.svg).toContain('Alpha · 12');
  });

  it('renders progress bars and heatmaps', () => {
    const progressTable = parseDataTable('task,done\nTests,82%\nDocs,54%\nReview,20%\n', '.csv').table!;
    const progress = renderChartSvg(progressTable, { type: 'progress' });
    expect(progress.error).toBeUndefined();
    expect(progress.svg).toContain('aria-label="progress chart"');
    expect(progress.svg).toContain('Tests');
    expect(progress.svg).toContain('82%');
    expect((progress.svg!.match(/<rect/g) ?? []).length).toBeGreaterThanOrEqual(6);

    const heatTable = parseDataTable('region,Q1,Q2,Q3\nNorth,12,30,18\nSouth,22,8,40\n', '.csv').table!;
    const heatmap = renderChartSvg(heatTable, { type: 'heatmap' });
    expect(heatmap.error).toBeUndefined();
    expect(heatmap.svg).toContain('aria-label="heatmap chart"');
    expect(heatmap.svg).toContain('North');
    expect(heatmap.svg).toContain('Q2');
    expect(heatmap.svg).toContain('fill-opacity');
    expect(heatmap.height).toBeGreaterThan(0);
  });

  it('reports invalid chart options and data', () => {
    expect(renderChartSvg(table, { type: 'radar' }).error).toMatch(/Unsupported chart type/);
    expect(renderChartSvg(table, { type: 'bar', y: 'missing' }).error).toMatch(/not found/);
    const textOnly = parseDataTable('name,note\nA,hello\n', '.csv').table!;
    expect(renderChartSvg(textOnly, { type: 'bar' }).error).toMatch(/No numeric column/);
    expect(renderChartSvg(textOnly, { type: 'heatmap' }).error).toMatch(/numeric column/);
    expect(renderChartSvg(table, { type: 'heatmap', x: 'missing' }).error).toMatch(/not found/);
  });

  it('uses inline Markdown tables for chart and datatable blocks', () => {
    const source = ':::chart type="bar" title="Inline chart" width="480" height="260"\n| Variant | Rate |\n| --- | ---: |\n| A | 12 |\n| B | 18 |\n:::\n\n:::datatable title="Inline data"\n| Name | Score |\n| --- | ---: |\n| A | 1 |\n:::\n';
    const doc = parseDocFile(join(tmpdir(), 'inline.md'), source, 'inline', 'inline.html');
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('aria-label="bar chart"');
    expect(html).toContain('width="480" height="260"');
    expect(html).toContain('Inline chart');
    expect(html).toContain('data-sortable');
    expect(html).toContain('>A</td>');

    const dir = mkdtempSync(join(tmpdir(), 'flowdoc-chart-inline-'));
    try {
      const file = join(dir, 'report.md');
      writeFileSync(file, source);
      expect(checkInput(file).diagnostics).toEqual([]);
      const missing = join(dir, 'missing.md');
      writeFileSync(missing, ':::chart type="bar"\nNo table here.\n:::\n');
      const missingResult = checkInput(missing);
      expect(missingResult.diagnostics.some((diagnostic) => diagnostic.code === 'INVALID_CHART' && /Markdown table/.test(diagnostic.message))).toBe(true);
      const badType = join(dir, 'bad.md');
      writeFileSync(badType, ':::chart type="radar"\n| A | B |\n| --- | ---: |\n| x | 1 |\n:::\n');
      expect(checkInput(badType).diagnostics.some((diagnostic) => diagnostic.code === 'INVALID_CHART')).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
