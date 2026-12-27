import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { serveProject } from '../src/serve.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-serve-'));
const input = join(root, 'content');
mkdirSync(join(input, 'pages'), { recursive: true });
mkdirSync(join(input, 'docs'), { recursive: true });
writeFileSync(join(input, 'pages', 'index.md'), '---\ntitle: Home\n---\n\nHello preview.\n');
writeFileSync(join(input, 'docs', 'guide.md'), '---\ntitle: Guide\n---\n\nGuide content.\n');

afterAll(() => rmSync(root, { recursive: true, force: true }));

async function waitFor(check: () => Promise<boolean>, timeout = 4000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

describe('flowdoc serve', () => {
  it('serves the built site, health endpoint, live reload, and watches changes', async () => {
    const handle = await serveProject({ input, out: join(root, 'preview'), port: 0, watch: true });
    try {
      const home = await fetch(handle.url);
      expect(home.status).toBe(200);
      const html = await home.text();
      expect(html).toContain('Hello preview.');
      expect(html).toContain('/__flowdoc/events');

      const guide = await fetch(`${handle.url}guide`);
      expect(guide.status).toBe(200);
      expect(await guide.text()).toContain('Guide content.');

      const health = await fetch(`${handle.url}__flowdoc/health`);
      expect(await health.json()).toEqual({ ok: true });

      const missing = await fetch(`${handle.url}missing.html`);
      expect(missing.status).toBe(404);

      writeFileSync(join(input, 'pages', 'index.md'), '---\ntitle: Home\n---\n\nUpdated preview.\n');
      const updated = await waitFor(async () => {
        const response = await fetch(handle.url);
        return response.ok && (await response.text()).includes('Updated preview.');
      });
      expect(updated).toBe(true);
    } finally {
      await handle.close();
    }
  });

  it('previews a single Markdown report with live reload', async () => {
    const report = join(root, 'report.md');
    writeFileSync(report, '---\ntitle: Live Report\nstatus: draft\n---\n\n:::summary\nFirst version.\n:::\n');
    const handle = await serveProject({ input: report, out: join(root, 'report-preview'), port: 0, watch: true });
    try {
      const first = await fetch(handle.url);
      expect(first.status).toBe(200);
      const html = await first.text();
      expect(html).toContain('<title>Live Report</title>');
      expect(html).toContain('First version.');
      expect(html).toContain('/__flowdoc/events');

      writeFileSync(report, '---\ntitle: Live Report\nstatus: draft\n---\n\n:::summary\nSecond version.\n:::\n');
      const updated = await waitFor(async () => {
        const response = await fetch(handle.url);
        return response.ok && (await response.text()).includes('Second version.');
      });
      expect(updated).toBe(true);
    } finally {
      await handle.close();
    }
  });

  it('saves and returns human review decisions for a report', async () => {
    const report = join(root, 'reviewable.md');
    writeFileSync(report, '---\ntitle: Reviewable Report\nversion: v3\nstatus: needs-review\nreview: true\n---\n\nBody.\n');
    const handle = await serveProject({ input: report, out: join(root, 'review-preview'), port: 0, watch: false });
    try {
      const html = await (await fetch(handle.url)).text();
      expect(html).toContain('<section class="report-review"');
      expect(html).toContain('data-review-latest');

      const missing = await fetch(`${handle.url}__flowdoc/review`);
      expect(missing.status).toBe(200);
      expect(await missing.json()).toMatchObject({ ok: true, exists: false, review: null });

      const response = await fetch(`${handle.url}__flowdoc/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          decision: 'changes-requested',
          reviewer: 'Reviewer A',
          comment: 'Clarify risk section.',
          reviewedAt: '2026-12-27T12:00:00.000Z',
          sectionComments: [{ section: 'Summary', headingId: 'summary', comment: 'Add latency numbers.' }, { section: 'Empty', comment: '   ' }],
        }),
      });
      expect(response.status).toBe(200);
      const saved = await response.json() as { ok: boolean; path: string; review: Record<string, unknown> };
      expect(saved.ok).toBe(true);
      expect(saved.review).toMatchObject({
        report: 'reviewable.md',
        title: 'Reviewable Report',
        version: 'v3',
        decision: 'changes-requested',
        reviewer: 'Reviewer A',
        comment: 'Clarify risk section.',
        sectionComments: [{ section: 'Summary', headingId: 'summary', comment: 'Add latency numbers.' }],
        reviewedAt: '2026-12-27T12:00:00.000Z',
      });
      expect(typeof saved.review.reportHash).toBe('string');
      expect(existsSync(saved.path)).toBe(true);
      expect(readFileSync(saved.path, 'utf8')).toContain('Clarify risk section.');

      const fetched = await fetch(`${handle.url}__flowdoc/review`);
      expect(await fetched.json()).toMatchObject({ ok: true, exists: true, stale: false, review: { decision: 'changes-requested' } });

      writeFileSync(report, '---\ntitle: Reviewable Report\nversion: v4\nstatus: needs-review\nreview: true\n---\n\nBody changed.\n');
      const stale = await fetch(`${handle.url}__flowdoc/review`);
      expect(await stale.json()).toMatchObject({ ok: true, exists: true, stale: true });

      const invalid = await fetch(`${handle.url}__flowdoc/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: 'maybe' }),
      });
      expect(invalid.status).toBe(400);
      const badSections = await fetch(`${handle.url}__flowdoc/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: 'approved', sectionComments: 'nope' }),
      });
      expect(badSections.status).toBe(400);
    } finally {
      await handle.close();
    }
  });

  it('applies redact, offline, and lang options to report previews', async () => {
    const report = join(root, 'secure-preview.md');
    writeFileSync(report, '---\ntitle: Secure Preview\n---\n\nSecret sk-abc123 and ![Remote](https://example.com/x.png)\n');
    const handle = await serveProject({
      input: report,
      out: join(root, 'secure-preview-out'),
      port: 0,
      watch: false,
      redact: ['sk-[a-z0-9]+'],
      offline: true,
      lang: 'zh-CN',
    });
    try {
      const html = await (await fetch(handle.url)).text();
      expect(html).not.toContain('sk-abc123');
      expect(html).toContain('[REDACTED]');
      expect(html).not.toContain('https://example.com/x.png');
      expect(html).toContain('Remote');
      expect(html).toContain('<html lang="zh-CN"');
    } finally {
      await handle.close();
    }
  });
});
