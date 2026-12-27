import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { diffReports, renderDiffHtml, renderDiffText } from '../src/diff.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-diff-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function write(name: string, content: string): string {
  const path = join(root, name);
  writeFileSync(path, content);
  return path;
}

const oldDoc = write(
  'old.md',
  `---
title: Status Report
status: needs-review
version: v1
---

## Summary

:::summary
- First finding
- Second finding
:::

Old paragraph.

:::metrics
| Metric | Value |
| --- | ---: |
| Coverage | 80% |
:::
`
);

const newDoc = write(
  'new.md',
  `---
title: Status Report
status: approved
version: v2
---

## Summary

:::summary
- First finding
- Second finding updated
- Third finding
:::

New paragraph.

:::metrics
| Metric | Value |
| --- | ---: |
| Coverage | 87% |
:::

:::risk
New risk.
:::
`
);

describe('flowdoc diff', () => {
  it('reports metadata, report block, and line-level changes', () => {
    const diff = diffReports(oldDoc, newDoc);
    expect(diff.identical).toBe(false);
    expect(diff.metadata).toEqual([
      { field: 'status', before: 'needs-review', after: 'approved' },
      { field: 'version', before: 'v1', after: 'v2' },
    ]);
    expect(diff.blocks).toEqual([{ kind: 'risk', status: 'added' }]);
    expect(diff.stats.added).toBeGreaterThan(0);
    expect(diff.stats.removed).toBeGreaterThan(0);
    const removed = diff.hunks.flatMap((hunk) => hunk.lines).filter((line) => line.type === 'remove').map((line) => line.text);
    const added = diff.hunks.flatMap((hunk) => hunk.lines).filter((line) => line.type === 'add').map((line) => line.text);
    expect(removed).toContain('- Second finding');
    expect(added).toContain('- Second finding updated');
    expect(removed).toContain('Old paragraph.');
    expect(added).toContain('New paragraph.');
    expect(added).toContain('New risk.');
    const firstLine = diff.hunks[0].lines[0];
    expect(firstLine.oldLine).toBe(8);
    expect(firstLine.newLine).toBe(8);
  });

  it('returns an identical diff for unchanged reports and handles added/removed metadata', () => {
    const same = diffReports(newDoc, newDoc);
    expect(same.identical).toBe(true);
    expect(same.metadata).toEqual([]);
    expect(same.hunks).toEqual([]);
    expect(renderDiffText(same)).toBe('No changes.\n');

    const removedField = write('no-review.md', '---\ntitle: Status Report\nstatus: approved\n---\n\nBody.\n');
    const changed = diffReports(newDoc, removedField);
    expect(changed.metadata).toEqual([{ field: 'version', before: 'v2', after: '' }]);
  });

  it('renders a text patch with metadata and hunk headers', () => {
    const text = renderDiffText(diffReports(oldDoc, newDoc));
    expect(text).toContain('# Metadata changes');
    expect(text).toContain('- status: needs-review');
    expect(text).toContain('+ status: approved');
    expect(text).toContain('+ :::risk');
    expect(text).toContain('--- ');
    expect(text).toContain('@@ -8,');
    expect(text).toContain('-Old paragraph.');
    expect(text).toContain('+New paragraph.');
  });

  it('renders a self-contained, escaped HTML diff page', () => {
    const dangerous = write('danger.md', '---\ntitle: Danger\n---\n\nBody.\n');
    const dangerousNew = write('danger-new.md', '---\ntitle: Danger <script>alert(1)</script>\n---\n\nBody <img src=x onerror=alert(1)>.\n');
    const diff = diffReports(dangerous, dangerousNew);
    const html = renderDiffHtml(diff, { theme: 'flexoki' });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain('<style>');
    expect(html).not.toContain('<link rel="stylesheet"');
    expect(html).not.toContain('<script src=');
    expect(html).toContain('Report changes');
    expect(html).toContain('data-theme-toggle');
    expect(html).toContain('data-theme-option="material-blue"');
    expect(html).toContain('diff-meta-table');
    expect(html).toContain('diff-line-add');
    expect(html).toContain('diff-line-remove');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
  });
});
