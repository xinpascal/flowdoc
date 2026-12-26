export interface CodeMeta {
  title?: string;
  highlightedLines: Set<number>;
}

export function parseCodeMeta(meta: string | null | undefined): CodeMeta {
  const titleMatch = meta?.match(/(?:^|\s)title=(?:"([^"]+)"|'([^']+)'|([^\s]+))/);
  const title = titleMatch?.[1] ?? titleMatch?.[2] ?? titleMatch?.[3];
  const highlightedLines = new Set<number>();
  const spec = meta?.match(/\{([\d,\s-]+)\}/);
  if (spec) {
    for (const part of spec[1].split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const range = /^(\d+)\s*-\s*(\d+)$/.exec(trimmed);
      if (range) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        for (let line = Math.min(start, end); line <= Math.max(start, end); line++) {
          if (line > 0) highlightedLines.add(line);
        }
      } else if (/^\d+$/.test(trimmed)) {
        const line = Number(trimmed);
        if (line > 0) highlightedLines.add(line);
      }
    }
  }
  return { title, highlightedLines };
}
