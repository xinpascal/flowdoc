import { describe, expect, it } from 'vitest';
import { renderChartSvg } from '../src/chart.js';
import { parseDataTable } from '../src/dataTable.js';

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
});
