import { render } from '@flowdoc/pele';
import type { MermaidResult } from './types.js';

let counter = 0;

export function renderMermaid(source: string, idPrefix?: string, maxWidth?: number): MermaidResult {
  const prefix = idPrefix ?? `diagram-${++counter}-`;
  try {
    const result = render(source, { idPrefix: prefix, ...(maxWidth !== undefined ? { maxWidth } : {}) });
    return { svg: result.svg, width: result.width, height: result.height };
  } catch (error) {
    return { svg: '', width: 0, height: 0, error: error instanceof Error ? error.message : String(error) };
  }
}
