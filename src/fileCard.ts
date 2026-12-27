export interface FileTypeInfo {
  key: string;
  label: string;
  color: string;
}

const TYPES: Record<string, FileTypeInfo> = {
  pdf: { key: 'pdf', label: 'PDF', color: 'DC2626' },
  doc: { key: 'docx', label: 'DOC', color: '2563EB' },
  docx: { key: 'docx', label: 'DOCX', color: '2563EB' },
  xls: { key: 'sheet', label: 'XLS', color: '16A34A' },
  xlsx: { key: 'sheet', label: 'XLSX', color: '16A34A' },
  csv: { key: 'sheet', label: 'CSV', color: '16A34A' },
  ppt: { key: 'slides', label: 'PPT', color: 'EA580C' },
  pptx: { key: 'slides', label: 'PPTX', color: 'EA580C' },
  zip: { key: 'archive', label: 'ZIP', color: '7C3AED' },
  rar: { key: 'archive', label: 'RAR', color: '7C3AED' },
  '7z': { key: 'archive', label: '7Z', color: '7C3AED' },
  gz: { key: 'archive', label: 'GZ', color: '7C3AED' },
  tar: { key: 'archive', label: 'TAR', color: '7C3AED' },
  png: { key: 'image', label: 'PNG', color: '0891B2' },
  jpg: { key: 'image', label: 'JPG', color: '0891B2' },
  jpeg: { key: 'image', label: 'JPG', color: '0891B2' },
  gif: { key: 'image', label: 'GIF', color: '0891B2' },
  svg: { key: 'image', label: 'SVG', color: '0891B2' },
  webp: { key: 'image', label: 'WEBP', color: '0891B2' },
  md: { key: 'text', label: 'MD', color: '64748B' },
  txt: { key: 'text', label: 'TXT', color: '64748B' },
  json: { key: 'code', label: 'JSON', color: '475569' },
  yaml: { key: 'code', label: 'YAML', color: '475569' },
  yml: { key: 'code', label: 'YML', color: '475569' },
  js: { key: 'code', label: 'JS', color: '475569' },
  ts: { key: 'code', label: 'TS', color: '475569' },
  html: { key: 'code', label: 'HTML', color: '475569' },
  css: { key: 'code', label: 'CSS', color: '475569' },
};

export function fileTypeInfo(nameOrHref: string): FileTypeInfo {
  const clean = nameOrHref.split(/[?#]/)[0];
  const match = clean.match(/\.([A-Za-z0-9]+)$/);
  const extension = match?.[1]?.toLowerCase() ?? '';
  const known = TYPES[extension];
  if (known) return known;
  const label = extension ? extension.toUpperCase() : 'FILE';
  return { key: 'file', label: label.length > 5 ? label.slice(0, 5) : label, color: '64748B' };
}

export function formatFileSize(bytes: number | undefined): string | undefined {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
