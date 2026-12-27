import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
});
