export const DEFAULT_REDACT_PLACEHOLDER = '[REDACTED]';

export function validateRedactPatterns(patterns: string[]): void {
  for (const pattern of patterns) {
    if (!pattern) throw new Error('Redact pattern must not be empty.');
    try {
      new RegExp(pattern, 'g');
    } catch (error) {
      throw new Error(`Invalid redact pattern "${pattern}": ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export function applyRedaction(text: string, patterns: string[] | undefined, placeholder = DEFAULT_REDACT_PLACEHOLDER): string {
  if (!patterns || patterns.length === 0) return text;
  validateRedactPatterns(patterns);
  let result = text;
  for (const pattern of patterns) {
    result = result.replace(new RegExp(pattern, 'g'), placeholder);
  }
  return result;
}

export function redactData<T>(value: T, patterns: string[] | undefined, placeholder = DEFAULT_REDACT_PLACEHOLDER): T {
  if (!patterns || patterns.length === 0) return value;
  if (typeof value === 'string') return applyRedaction(value, patterns, placeholder) as T;
  if (Array.isArray(value)) return value.map((item) => redactData(item, patterns, placeholder)) as T;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.entries(record).map(([key, item]) => [key, redactData(item, patterns, placeholder)])) as T;
  }
  return value;
}
