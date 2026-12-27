import type { DataTable } from './dataTable.js';

export interface ChartOptions {
  type?: string;
  x?: string;
  y?: string;
  width?: number;
  height?: number;
}

export interface ChartResult {
  svg?: string;
  width: number;
  height: number;
  error?: string;
}

const FALLBACK_SERIES = ['#205ea6', '#24837b', '#66800b', '#ad8301', '#bc5215', '#af3029', '#5e409d', '#a02f6f'];

const escapeXml = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

function parseNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const clean = trimmed.replace(/[,$\s]/g, '').replace(/%$/, '');
  if (clean === '' || Number.isNaN(Number(clean))) return undefined;
  return Number(clean);
}

function color(index: number): string {
  const slot = (index % FALLBACK_SERIES.length) + 1;
  return `var(--pele-series-${slot}, ${FALLBACK_SERIES[(slot - 1) % FALLBACK_SERIES.length]})`;
}

function findByColumn(table: DataTable, name: string | undefined, fallback?: number): number {
  if (!name) return fallback ?? -1;
  const index = table.columns.findIndex((column) => column === name || column.toLowerCase() === name.toLowerCase());
  return index >= 0 ? index : fallback ?? -1;
}

function resolveSeries(table: DataTable, options: ChartOptions): { labels: string[]; values: number[]; suffix: string } | { error: string } {
  const xIndex = findByColumn(table, options.x, 0);
  if (xIndex < 0) return { error: `Chart x column not found: ${options.x}` };
  let yIndex = findByColumn(table, options.y);
  if (yIndex < 0) {
    if (options.y) return { error: `Chart y column not found: ${options.y}` };
    yIndex = table.numeric.findIndex((numeric, index) => numeric && index !== xIndex);
  }
  if (yIndex < 0) {
    yIndex = table.columns.findIndex((_, index) => index !== xIndex && table.rows.some((row) => parseNumber(row[index] ?? '') !== undefined));
  }
  if (yIndex < 0) return { error: 'No numeric column found for chart data.' };
  const labels: string[] = [];
  const values: number[] = [];
  for (const row of table.rows) {
    const value = parseNumber(row[yIndex] ?? '');
    if (value === undefined) continue;
    labels.push(row[xIndex] ?? '');
    values.push(value);
  }
  if (values.length === 0) return { error: 'Chart data has no numeric values.' };
  const suffix = table.rows.length > 0 && table.rows.every((row) => /%\s*$/.test(row[yIndex] ?? '')) ? '%' : '';
  return { labels, values, suffix };
}

function formatTick(value: number, suffix: string): string {
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded}${suffix}`;
}

function axisChart(type: 'bar' | 'line', labels: string[], values: number[], suffix: string, width: number, height: number): string {
  const padding = { top: 20, right: 18, bottom: 46, left: 52 };
  const plotW = Math.max(40, width - padding.left - padding.right);
  const plotH = Math.max(40, height - padding.top - padding.bottom);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  const y = (value: number): number => padding.top + ((max - value) / range) * plotH;
  const parts: string[] = [];
  const gridColor = 'var(--line-active, #d8d8d8)';
  const textColor = 'var(--fg-secondary, #1f1f1f)';
  const mutedColor = 'var(--muted, #6e6e6e)';
  for (let tick = 0; tick <= 4; tick++) {
    const value = max - (range * tick) / 4;
    const tickY = y(value);
    parts.push(`<line x1="${padding.left}" y1="${tickY.toFixed(1)}" x2="${width - padding.right}" y2="${tickY.toFixed(1)}" stroke="${gridColor}" stroke-width="1" />`);
    parts.push(`<text x="${padding.left - 8}" y="${(tickY + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${mutedColor}">${escapeXml(formatTick(value, suffix))}</text>`);
  }
  const baseline = y(0);
  parts.push(`<line x1="${padding.left}" y1="${baseline.toFixed(1)}" x2="${width - padding.right}" y2="${baseline.toFixed(1)}" stroke="${textColor}" stroke-width="1" />`);
  const step = plotW / values.length;
  const labelEvery = values.length > 12 ? Math.ceil(values.length / 12) : 1;
  labels.forEach((label, index) => {
    if (index % labelEvery !== 0) return;
    const labelX = padding.left + step * index + step / 2;
    const short = label.length > 12 ? `${label.slice(0, 11)}…` : label;
    parts.push(`<text x="${labelX.toFixed(1)}" y="${height - 16}" text-anchor="middle" font-size="11" fill="${mutedColor}">${escapeXml(short)}</text>`);
  });
  if (type === 'bar') {
    const barWidth = Math.max(4, Math.min(46, step * 0.62));
    values.forEach((value, index) => {
      const x = padding.left + step * index + (step - barWidth) / 2;
      const valueY = y(value);
      const top = Math.min(valueY, baseline);
      const barHeight = Math.max(1, Math.abs(valueY - baseline));
      parts.push(`<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="3" fill="${color(index)}" />`);
    });
  } else {
    const points = values.map((value, index) => `${(padding.left + step * index + step / 2).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
    parts.push(`<polyline points="${points}" fill="none" stroke="${color(0)}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />`);
    values.forEach((value, index) => {
      const cx = padding.left + step * index + step / 2;
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${y(value).toFixed(1)}" r="4" fill="${color(0)}" stroke="var(--ink, #ffffff)" stroke-width="1.5" />`);
    });
  }
  const body = parts.join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${type} chart" style="font-family:var(--font-sans, sans-serif)">${body}</svg>`;
}

function pieChart(labels: string[], values: number[], suffix: string, width: number, height: number): string | { error: string } {
  const positive = values.map((value, index) => ({ label: labels[index] ?? '', value })).filter((item) => item.value > 0);
  const total = positive.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return { error: 'Pie chart requires positive values.' };
  const radius = Math.min(height - 56, 240) / 2;
  const cx = 28 + radius;
  const cy = height / 2;
  const parts: string[] = [];
  let angle = -Math.PI / 2;
  if (positive.length === 1) {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color(0)}" />`);
  } else {
    positive.forEach((item, index) => {
      const next = angle + (item.value / total) * Math.PI * 2;
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(next);
      const y2 = cy + radius * Math.sin(next);
      const large = next - angle > Math.PI ? 1 : 0;
      parts.push(`<path d="M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${color(index)}" stroke="var(--ink, #ffffff)" stroke-width="1.5" />`);
      angle = next;
    });
  }
  const legendX = cx + radius + 32;
  positive.slice(0, 12).forEach((item, index) => {
    const legendY = cy - (Math.min(positive.length, 12) * 22) / 2 + index * 22 + 11;
    parts.push(`<rect x="${legendX}" y="${(legendY - 9).toFixed(1)}" width="11" height="11" rx="2" fill="${color(index)}" />`);
    const label = item.label.length > 20 ? `${item.label.slice(0, 19)}…` : item.label;
    parts.push(`<text x="${legendX + 18}" y="${(legendY + 1).toFixed(1)}" font-size="12" fill="var(--fg-secondary, #1f1f1f)">${escapeXml(label)} · ${escapeXml(formatTick(item.value, suffix))}</text>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="pie chart" style="font-family:var(--font-sans, sans-serif)">${parts.join('')}</svg>`;
}

export function renderChartSvg(table: DataTable, options: ChartOptions = {}): ChartResult {
  const type = (options.type ?? 'bar').trim().toLowerCase();
  if (type !== 'bar' && type !== 'line' && type !== 'pie') {
    return { width: 0, height: 0, error: `Unsupported chart type "${options.type}". Use bar, line, or pie.` };
  }
  const series = resolveSeries(table, options);
  if ('error' in series) return { width: 0, height: 0, error: series.error };
  const width = options.width && options.width > 0 ? options.width : 640;
  const height = options.height && options.height > 0 ? options.height : (type === 'pie' ? 340 : 320);
  if (type === 'pie') {
    const svg = pieChart(series.labels, series.values, series.suffix, width, height);
    if (typeof svg !== 'string') return { width, height, error: svg.error };
    return { width, height, svg };
  }
  return { width, height, svg: axisChart(type, series.labels, series.values, series.suffix, width, height) };
}
