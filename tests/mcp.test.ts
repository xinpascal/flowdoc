import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { handleMcpMessage } from '../src/mcp.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-mcp-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function toolText(response: unknown): { text: string; isError: boolean } {
  const result = (response as { result: { content: { text: string }[]; isError: boolean } }).result;
  return { text: result.content[0].text, isError: result.isError };
}

describe('flowdoc MCP server', () => {
  it('handles initialize, tools/list, check_report, render_report, and templates', async () => {
    const init = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    expect((init as { result: { serverInfo: { name: string }; protocolVersion: string } }).result.serverInfo.name).toBe('flowdoc');
    expect((init as { result: { protocolVersion: string } }).result.protocolVersion).toBe('2025-06-18');

    const list = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const names = (list as { result: { tools: { name: string }[] } }).result.tools.map((tool) => tool.name);
    expect(names).toEqual(['check_report', 'render_report', 'render_slides', 'preview_report', 'stop_preview', 'list_templates', 'get_template', 'diff_reports', 'read_review']);

    const templates = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_templates', arguments: {} } }));
    expect(templates.isError).toBe(false);
    expect(JSON.parse(templates.text).templates.map((template: { name: string }) => template.name)).toContain('status-report');

    const details = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 40, method: 'tools/call', params: { name: 'get_template', arguments: { name: 'experiment-report' } } }));
    expect(details.isError).toBe(false);
    const template = JSON.parse(details.text) as { name: string; files: { path: string; content: string }[] };
    expect(template.name).toBe('experiment-report');
    expect(template.files.find((file) => file.path === 'report.md')?.content).toContain(':::chart type="bar"');
    expect(template.files.find((file) => file.path === 'results.csv')?.content).toContain('Control');
    const unknownTemplate = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 41, method: 'tools/call', params: { name: 'get_template', arguments: { name: 'missing' } } }));
    expect(unknownTemplate.isError).toBe(true);

    const report = join(root, 'report.md');
    writeFileSync(report, '---\ntitle: MCP Report\nstatus: draft\n---\n\n:::summary\nReady.\n:::\n');
    const checked = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_report', arguments: { path: report } } }));
    expect(checked.isError).toBe(false);
    expect(JSON.parse(checked.text).ok).toBe(true);

    const out = join(root, 'out', 'report.html');
    const rendered = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'render_report', arguments: { path: report, out } } }));
    expect(rendered.isError).toBe(false);
    expect(existsSync(out)).toBe(true);
    expect(JSON.parse(rendered.text).outputs[0].format).toBe('html');

    const manifestOut = join(root, 'out', 'manifest.html');
    const withManifest = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'render_report', arguments: { path: report, out: manifestOut, manifest: true } } }));
    expect(withManifest.isError).toBe(false);
    expect(JSON.parse(withManifest.text).manifest).toBe(join(root, 'out', 'manifest.manifest.json'));
    expect(existsSync(join(root, 'out', 'manifest.manifest.json'))).toBe(true);

    const strictOut = join(root, 'out', 'strict.html');
    const strict = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'render_report', arguments: { path: report, out: strictOut, noScript: true } } }));
    expect(strict.isError).toBe(false);
    expect(readFileSync(strictOut, 'utf8')).toContain("script-src 'none'");

    const deck = join(root, 'deck.md');
    writeFileSync(deck, '---\ntitle: MCP Deck\n---\n\n# Slide One\n\nHello.\n\n---\n\n# Slide Two\n\nBye.\n');
    const deckOut = join(root, 'out', 'deck.html');
    const slides = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'render_slides', arguments: { path: deck, out: deckOut, manifest: true } } }));
    expect(slides.isError).toBe(false);
    expect(JSON.parse(slides.text)).toMatchObject({ ok: true, slides: 3, outputs: [{ format: 'html' }] });
    expect(existsSync(join(root, 'out', 'deck.manifest.json'))).toBe(true);
    expect(readFileSync(deckOut, 'utf8')).toContain('slide-cover');

    const noReview = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'read_review', arguments: { path: report } } }));
    expect(JSON.parse(noReview.text)).toMatchObject({ ok: true, exists: false, review: null });

    writeFileSync(join(root, 'report.review.json'), JSON.stringify({ decision: 'approved', reviewer: 'Alice', reportHash: 'stale-hash' }));
    const review = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'read_review', arguments: { path: report } } }));
    expect(JSON.parse(review.text)).toMatchObject({ ok: true, exists: true, stale: true, review: { decision: 'approved', reviewer: 'Alice' } });

    const nextReport = join(root, 'report-v2.md');
    writeFileSync(nextReport, '---\ntitle: MCP Report\nstatus: approved\n---\n\n:::summary\nUpdated.\n:::\n');
    const diff = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'diff_reports', arguments: { oldPath: report, newPath: nextReport } } }));
    expect(JSON.parse(diff.text)).toMatchObject({ identical: false, metadata: expect.arrayContaining([{ field: 'status', before: 'draft', after: 'approved' }]) });
  });

  it('returns protocol errors and tool errors without crashing', async () => {
    const unknown = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'unknown/method' });
    expect((unknown as { error: { code: number } }).error.code).toBe(-32601);
    const failed = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'check_report', arguments: { path: join(root, 'missing.md') } } }));
    expect(failed.isError).toBe(true);
    expect(await handleMcpMessage({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeUndefined();
  });

  it('starts and stops local preview servers for reports', async () => {
    const report = join(root, 'preview.md');
    writeFileSync(report, '---\ntitle: Preview Through MCP\n---\n\n## Summary\n\nLive preview content.\n');
    const started = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'preview_report', arguments: { path: report, watch: false } } }));
    expect(started.isError).toBe(false);
    const info = JSON.parse(started.text) as { ok: boolean; url: string; port: number; kind: string };
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('report');
    expect(info.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    const page = await fetch(info.url);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Live preview content.');

    const stopped = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'stop_preview', arguments: { url: info.url } } }));
    expect(stopped.isError).toBe(false);
    expect(JSON.parse(stopped.text)).toEqual({ ok: true, stopped: [info.url] });
    await expect(fetch(info.url)).rejects.toThrow();
    const again = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'stop_preview', arguments: { url: info.url } } }));
    expect(again.isError).toBe(true);
  });

  it('accepts markdown content instead of a file path', async () => {
    const checked = toolText(await handleMcpMessage({
      jsonrpc: '2.0', id: 30, method: 'tools/call',
      params: { name: 'check_report', arguments: { markdown: '---\ntitle: Inline\n---\n\n## Summary\n\nHello.\n' } },
    }));
    expect(checked.isError).toBe(false);
    expect(JSON.parse(checked.text).ok).toBe(true);

    const broken = toolText(await handleMcpMessage({
      jsonrpc: '2.0', id: 31, method: 'tools/call',
      params: { name: 'check_report', arguments: { markdown: '[bad](./missing.md)\n' } },
    }));
    expect(broken.isError).toBe(false);
    expect(JSON.parse(broken.text).diagnostics.some((diagnostic: { code: string }) => diagnostic.code === 'BROKEN_LINK')).toBe(true);

    const reportOut = join(root, 'inline-report', 'report.html');
    const rendered = toolText(await handleMcpMessage({
      jsonrpc: '2.0', id: 32, method: 'tools/call',
      params: { name: 'render_report', arguments: { markdown: '---\ntitle: From Markdown\n---\n\nHello inline.\n', out: reportOut } },
    }));
    expect(rendered.isError).toBe(false);
    expect(readFileSync(reportOut, 'utf8')).toContain('Hello inline.');

    const slideOut = join(root, 'inline-slides', 'deck.html');
    const slides = toolText(await handleMcpMessage({
      jsonrpc: '2.0', id: 33, method: 'tools/call',
      params: { name: 'render_slides', arguments: { markdown: '---\ntitle: Inline Deck\n---\n\n# One\n\nHi\n', out: slideOut } },
    }));
    expect(slides.isError).toBe(false);
    expect(readFileSync(slideOut, 'utf8')).toContain('Inline Deck');

    const started = toolText(await handleMcpMessage({
      jsonrpc: '2.0', id: 34, method: 'tools/call',
      params: { name: 'preview_report', arguments: { markdown: '---\ntitle: Inline Preview\n---\n\nPreview body.\n', watch: false } },
    }));
    expect(started.isError).toBe(false);
    const info = JSON.parse(started.text) as { url: string; kind: string; input: string };
    expect(info).toMatchObject({ kind: 'report', input: 'markdown' });
    expect(await (await fetch(info.url)).text()).toContain('Preview body.');
    const stopped = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 35, method: 'tools/call', params: { name: 'stop_preview', arguments: { url: info.url } } }));
    expect(stopped.isError).toBe(false);

    const neither = toolText(await handleMcpMessage({ jsonrpc: '2.0', id: 36, method: 'tools/call', params: { name: 'render_report', arguments: {} } }));
    expect(neither.isError).toBe(true);
    expect(neither.text).toMatch(/path or markdown/);
  });
});
