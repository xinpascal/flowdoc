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

  it('reports invalid chart options and data', () => {
    expect(renderChartSvg(table, { type: 'radar' }).error).toMatch(/Unsupported chart type/);
    expect(renderChartSvg(table, { type: 'bar', y: 'missing' }).error).toMatch(/not found/);
    const textOnly = parseDataTable('name,note\nA,hello\n', '.csv').table!;
    expect(renderChartSvg(textOnly, { type: 'bar' }).error).toMatch(/No numeric column/);
  });
});
