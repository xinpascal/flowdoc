import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import type { Nodes, Table } from 'mdast';
import { localAssetPath } from './assets.js';
import { plainText } from './markdown.js';
import type { ParsedDoc } from './types.js';

export interface DataTable {
  columns: string[];
  rows: string[][];
  numeric: boolean[];
}

export interface DataTableResult {
  table?: DataTable;
  error?: string;
}

function parseDelimited(input: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function detectNumeric(columns: string[], rows: string[][]): boolean[] {
  return columns.map((_, columnIndex) => {
    const values = rows.map((row) => row[columnIndex] ?? '').filter((value) => value.trim() !== '');
    return values.length > 0 && values.every((value) => /^-?[\d,]+(?:\.\d+)?%?$/.test(value.trim()));
  });
}

function makeTable(columns: string[], rows: string[][]): DataTable {
  const width = columns.length;
  return {
    columns,
    rows: rows.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? '')),
    numeric: detectNumeric(columns, rows),
  };
}

export function parseDataTable(content: string, extension: string): DataTableResult {
  const ext = extension.toLowerCase();
  if (ext === '.json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      return { error: `Invalid JSON data: ${error instanceof Error ? error.message : String(error)}` };
    }
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return { error: 'JSON data table is empty.' };
      if (parsed.every((item) => Array.isArray(item))) {
        const rows = parsed.map((row) => (row as unknown[]).map(cellText));
        const columns = rows[0] ?? [];
        if (columns.length === 0) return { error: 'JSON data table has no columns.' };
        return { table: makeTable(columns, rows.slice(1)) };
      }
      if (parsed.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
        const columns: string[] = [];
        for (const item of parsed) {
          for (const key of Object.keys(item as Record<string, unknown>)) {
            if (!columns.includes(key)) columns.push(key);
          }
        }
        const rows = parsed.map((item) => columns.map((column) => cellText((item as Record<string, unknown>)[column])));
        return { table: makeTable(columns, rows) };
      }
      return { error: 'JSON data table must be an array of objects or an array of arrays.' };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { columns?: unknown }).columns) && Array.isArray((parsed as { rows?: unknown }).rows)) {
      const raw = parsed as { columns: unknown[]; rows: unknown[] };
      const columns = raw.columns.map(cellText);
      const rows = raw.rows.map((row) => (Array.isArray(row) ? row.map(cellText) : [cellText(row)]));
      return { table: makeTable(columns, rows) };
    }
    return { error: 'JSON data table must be an array or { columns, rows }.' };
  }
  const delimiter = ext === '.tsv' ? '\t' : ',';
  const rows = parseDelimited(content, delimiter);
  if (rows.length === 0) return { error: 'Data table is empty.' };
  const columns = rows[0].map((column, index) => column.trim() || `Column ${index + 1}`);
  return { table: makeTable(columns, rows.slice(1)) };
}

export function loadDataTable(src: string, doc: ParsedDoc): DataTableResult {
  const path = localAssetPath(src, doc);
  if (!path) return { error: `Data source not found: ${src}` };
  try {
    const content = readFileSync(path, 'utf8');
    if (/\.json$/i.test(path)) return parseDataTable(content, '.json');
    if (/\.tsv$/i.test(path)) return parseDataTable(content, '.tsv');
    return parseDataTable(content, extname(path) || '.csv');
  } catch (error) {
    return { error: `Unable to read data source ${src}: ${error instanceof Error ? error.message : String(error)}` };
  }
}

export function dataTableFromMarkdownTable(node: Table): DataTable {
  const rows = (node.children as { children: Nodes[] }[]).map((row) => row.children.map((cell) => plainText(cell).trim().replace(/\s+/g, ' ')));
  const header = rows[0] ?? [];
  const columns = header.map((column, index) => column || `Column ${index + 1}`);
  return makeTable(columns, rows.slice(1));
}
