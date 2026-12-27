export const REPORT_STATUSES = ['draft', 'needs-review', 'needs-decision', 'approved', 'blocked'] as const;
export const REPORT_CONFIDENCE = ['low', 'medium', 'high'] as const;

export interface ReportAgent {
  name?: string;
  model?: string;
  runId?: string;
}

export interface ReportSource {
  id?: string;
  title?: string;
  href?: string;
  kind?: string;
}

export interface ReportMetadata {
  title?: string;
  description?: string;
  status?: string;
  audience?: string;
  version?: string;
  confidence?: string;
  generatedAt?: string;
  agent?: ReportAgent;
  sources?: ReportSource[];
  review?: boolean;
}

const text = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
};

export function parseReportMetadata(data: Record<string, unknown>): ReportMetadata {
  let agent: ReportAgent | undefined;
  if (typeof data.agent === 'string') {
    agent = { name: text(data.agent) };
  } else if (data.agent && typeof data.agent === 'object' && !Array.isArray(data.agent)) {
    const value = data.agent as Record<string, unknown>;
    const parsed = { name: text(value.name), model: text(value.model), runId: text(value.runId) };
    if (parsed.name || parsed.model || parsed.runId) agent = parsed;
  }

  let sources: ReportSource[] | undefined;
  if (Array.isArray(data.sources)) {
    const parsed = data.sources
      .map((item): ReportSource | undefined => {
        if (typeof item === 'string') return { href: text(item) };
        if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined;
        const value = item as Record<string, unknown>;
        const source = { id: text(value.id), title: text(value.title), href: text(value.href), kind: text(value.kind) };
        return source.href || source.title || source.id ? source : undefined;
      })
      .filter((item): item is ReportSource => item !== undefined);
    if (parsed.length > 0) sources = parsed;
  }

  return {
    title: text(data.title),
    description: text(data.description),
    status: text(data.status),
    audience: text(data.audience),
    version: text(data.version),
    confidence: text(data.confidence),
    generatedAt: text(data.generatedAt),
    agent,
    sources,
    review: data.review === true ? true : undefined,
  };
}
