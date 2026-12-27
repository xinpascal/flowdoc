import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-check-'));
const docs = join(root, 'docs');
mkdirSync(docs, { recursive: true });
writeFileSync(join(docs, 'ok.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
writeFileSync(
  join(docs, 'b.md'),
  `---
title: B
---

## Target
`
);
writeFileSync(
  join(docs, 'a.md'),
  `---
title: A
---

## Intro

[ok](./b.md#target)
[bad](./missing.md)
[bad anchor](./b.md#missing)
[javascript](javascript:alert(1))
![missing](./missing.png)
![](./ok.svg)

\`\`\`mermaid
flowchart TD
  A -->
\`\`\`

$\\frac{1}{$

| A | B |
| - | - |
| 1 |

Reference[^missing].

:::note
Unclosed block
`
);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('flowdoc check', () => {
  it('reports errors and warnings with file locations and codes', () => {
    const result = checkInput(root);
    expect(result.ok).toBe(false);
    const codes = new Set(result.diagnostics.map((diagnostic) => diagnostic.code));
    expect(codes).toEqual(new Set([
      'BROKEN_LINK',
      'BROKEN_ANCHOR',
      'UNSAFE_URL',
      'MISSING_IMAGE',
      'MISSING_ALT',
      'INVALID_MERMAID',
      'INVALID_MATH',
      'INVALID_TABLE',
      'MISSING_FOOTNOTE',
      'UNCLOSED_CONTAINER',
    ]));
    expect(result.diagnostics.every((diagnostic) => diagnostic.file.endsWith('.md'))).toBe(true);
    expect(result.diagnostics.find((diagnostic) => diagnostic.code === 'BROKEN_LINK')?.line).toBe(8);
    expect(result.diagnostics.find((diagnostic) => diagnostic.code === 'MISSING_ALT')?.severity).toBe('warning');
  });

  it('accepts the fixture documentation without diagnostics', () => {
    const result = checkInput('fixtures/content');
    expect(result).toEqual({ ok: true, diagnostics: [] });
  });

  it('warns on invalid report review metadata', () => {
    const file = join(root, 'review.md');
    writeFileSync(file, '---\ntitle: Review\nreview: maybe\n---\n\nBody.\n');
    const result = checkInput(file);
    expect(result.ok).toBe(true);
    expect(result.diagnostics.some((diagnostic) => diagnostic.code === 'INVALID_REPORT_METADATA' && /review/i.test(diagnostic.message))).toBe(true);
  });

  it('warns about remote images that will not be embedded', () => {
    const file = join(root, 'remote.md');
    writeFileSync(file, '---\ntitle: Remote\n---\n\n![Remote image](https://example.com/image.png)\n');
    const result = checkInput(file);
    expect(result.ok).toBe(true);
    expect(result.diagnostics.some((diagnostic) => diagnostic.code === 'REMOTE_IMAGE' && diagnostic.severity === 'warning')).toBe(true);
  });
});
