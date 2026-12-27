import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildReport } from '../src/report.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-report-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('flowdoc report', () => {
  it('renders a self-contained report with metadata and report blocks', async () => {
    writeFileSync(join(root, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    writeFileSync(join(root, 'data.csv'), 'name,score\nalpha,98.4\nbeta,87\n');
    writeFileSync(join(root, 'data.json'), '[{"name":"gamma","score":75}]');
    const input = join(root, 'report.md');
    writeFileSync(
      input,
      `---
title: 数据库迁移方案评估
description: 对三种迁移路径的风险与成本分析
agent:
  name: coding-agent
  model: sonnet-5
  runId: run-001
generatedAt: 2026-12-27T10:00:00+08:00
status: needs-review
audience: 架构评审组
version: v3
confidence: medium
sources:
  - title: Benchmark 原始结果
    href: ./benchmark.csv
---

## 摘要

:::status state="needs-decision"
等待评审组确认迁移窗口。
:::

:::summary
- 推荐方案 B
- 风险已列明
:::

:::metrics
| 指标 | 当前值 | 变化 |
| --- | ---: | ---: |
| 通过率 | 98.4% | +1.2% |
| 覆盖率 | 87% | +4.2% |
:::

:::actions
- [ ] @alice 确认窗口
- [x] @bob 完成压测
:::

:::decision owner="架构评审组"
是否批准在周六执行迁移？
:::

:::details title="Raw logs"
Hidden detail content.
:::

:::evidence
- Benchmark run 001
- Review checklist
:::

:::datatable src="./data.csv" title="CSV data"
:::

:::datatable src="./data.json" title="JSON data"
:::

:::chart type="bar" src="./data.csv" x="name" y="score" title="Score chart"
:::

:::risk
Legacy validation is the main risk.
:::

:::assumption
All sample rows are representative.
:::

:::limitation
The dataset covers only one quarter.
:::

![Logo](./logo.svg)
`
    );
    const output = join(root, 'out', 'report.html');
    const result = await buildReport({ input, out: output });
    expect(result.output).toBe(output);
    const html = readFileSync(output, 'utf8');
    expect(html).toContain('<title>数据库迁移方案评估</title>');
    expect(html).toContain('<style>');
    expect(html).not.toContain('<link rel="stylesheet"');
    expect(html).not.toContain('<script src=');
    expect(html).toContain('class="report-status-pill" data-state="needs-review"');
    expect(html).toContain('Needs review');
    expect(html).toContain('coding-agent');
    expect(html).toContain('run-001');
    expect(html).toContain('架构评审组');
    expect(html).toContain('class="report-status" data-state="needs-decision"');
    expect(html).toContain('等待评审组确认迁移窗口。');
    expect(html).toContain('class="report-summary"');
    expect(html).toContain('推荐方案 B');
    expect(html).toContain('class="report-metrics-grid"');
    expect(html).toContain('class="report-metric-value">98.4%</div>');
    expect(html).toContain('class="report-actions"');
    expect(html).toContain('@alice 确认窗口');
    expect(html).toContain('class="report-decision"');
    expect(html).toContain('Decision required · 架构评审组');
    expect(html).toContain('是否批准在周六执行迁移？');
    expect(html).toContain('data:image/svg+xml;base64,');
    expect(html).toContain('class="report-sources"');
    expect(html).toContain('Benchmark 原始结果');
    expect(html).toContain('class="report-details"');
    expect(html).toContain('<summary>Raw logs</summary>');
    expect(html).toContain('Hidden detail content.');
    expect(html).toContain('class="report-evidence"');
    expect(html).toContain('Benchmark run 001');
    expect(html).toContain('data-sortable');
    expect(html).toContain('<div class="report-block-label">CSV data</div>');
    expect(html).toContain('>98.4</td>');
    expect(html).toContain('<div class="report-block-label">JSON data</div>');
    expect(html).toContain('>gamma</td>');
    expect(html).toContain('class="report-chart"');
    expect(html).toContain('aria-label="bar chart"');
    expect(html).toContain('<div class="report-block-label">Score chart</div>');
    expect(html).toContain('class="report-admonition report-risk"');
    expect(html).toContain('Legacy validation is the main risk.');
    expect(html).toContain('class="report-admonition report-assumption"');
    expect(html).toContain('All sample rows are representative.');
    expect(html).toContain('class="report-admonition report-limitation"');
    expect(html).toContain('The dataset covers only one quarter.');
  });

  it('writes report.html into an output directory', async () => {
    const input = join(root, 'simple.md');
    writeFileSync(input, '---\ntitle: Simple Report\n---\n\nHello report.\n');
    const result = await buildReport({ input, out: join(root, 'bundle') + '/' });
    expect(result.output).toBe(join(root, 'bundle', 'report.html'));
    expect(readFileSync(result.output, 'utf8')).toContain('Hello report.');
  });

  it('includes the review form only when front matter enables review', async () => {
    const withReview = join(root, 'review.md');
    writeFileSync(withReview, '---\ntitle: Review Me\nversion: v2\nreview: true\n---\n\nBody.\n');
    const result = await buildReport({ input: withReview, out: join(root, 'review-out', 'report.html') });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('<section class="report-review"');
    expect(html).toContain('data-report="review.md"');
    expect(html).toContain('data-version="v2"');
    expect(html).toContain('data-review-decision="approved"');
    expect(html).toContain('data-review-decision="changes-requested"');

    const withoutReview = join(root, 'plain.md');
    writeFileSync(withoutReview, '---\ntitle: Plain\n---\n\nBody.\n');
    const plain = await buildReport({ input: withoutReview, out: join(root, 'plain-out', 'report.html') });
    expect(readFileSync(plain.output, 'utf8')).not.toContain('<section class="report-review"');
  });

  it('adds a CSP meta tag and supports a strict no-script mode', async () => {
    const input = join(root, 'strict.md');
    writeFileSync(input, '---\ntitle: Strict Report\nreview: true\n---\n\nBody.\n');
    const normal = await buildReport({ input, out: join(root, 'strict-normal', 'report.html') });
    const normalHtml = readFileSync(normal.output, 'utf8');
    expect(normalHtml).toContain('http-equiv="Content-Security-Policy"');
    expect(normalHtml).toContain("script-src 'unsafe-inline'");
    expect(normalHtml).toContain("connect-src 'self'");
    expect(normalHtml).toContain('<script>');
    expect(normalHtml).toContain('data-theme-toggle');
    expect(normalHtml).toContain('data-theme-option="material-blue"');
    expect(normalHtml).toContain('data-theme-option="flexoki" aria-pressed="true"');
    expect(normalHtml).toContain('html[data-theme-preset="classic-serif"]');

    const strict = await buildReport({ input, out: join(root, 'strict-noscript', 'report.html'), noScript: true });
    const strictHtml = readFileSync(strict.output, 'utf8');
    expect(strictHtml).toContain("script-src 'none'");
    expect(strictHtml).not.toContain('<script');
    expect(strictHtml).not.toContain('data-review-form');
    expect(strictHtml).toContain('class="report-page no-script"');
    expect(strictHtml).not.toContain('data-theme-toggle');
    expect(strictHtml).toContain('Body.');
  });

  it('builds a linked table of contents for multi-section reports', async () => {
    const input = join(root, 'toc.md');
    writeFileSync(input, '---\ntitle: TOC Report\n---\n\n## Summary\n\nText.\n\n### Details\n\nMore.\n\n## Next steps\n\nEnd.\n');
    const result = await buildReport({ input, out: join(root, 'toc-out', 'report.html') });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('<nav class="report-toc" aria-label="Contents">');
    expect(html).toContain('<a href="#summary">Summary</a>');
    expect(html).toContain('<a href="#details">Details</a>');
    expect(html).toContain('<a href="#next-steps">Next steps</a>');
    expect(html).toContain('id="summary"');
    expect(html).toContain('id="next-steps"');
  });

  it('writes a deterministic manifest with input and output hashes', async () => {
    const source = '---\ntitle: Manifest Report\nversion: v1\n---\n\nBody.\n';
    const input = join(root, 'manifest.md');
    writeFileSync(input, source);
    const result = await buildReport({ input, out: join(root, 'manifest-out', 'report.html'), manifest: true });
    expect(result.manifestPath).toBe(join(root, 'manifest-out', 'report.manifest.json'));
    const manifest = JSON.parse(readFileSync(result.manifestPath!, 'utf8')) as {
      tool: string;
      version: string;
      input: { path: string; bytes: number; sha256: string };
      metadata: { title?: string; version?: string };
      options: { theme: string; formats: string[]; allowRawHtml: boolean; noScript: boolean; title: string };
      outputs: Array<{ format: string; path: string; bytes: number; sha256: string }>;
    };
    expect(manifest.tool).toBe('flowdoc');
    expect(manifest.input).toMatchObject({ path: 'manifest.md', bytes: Buffer.byteLength(source) });
    expect(manifest.input.sha256).toBe(createHash('sha256').update(source).digest('hex'));
    expect(manifest.metadata).toMatchObject({ title: 'Manifest Report', version: 'v1' });
    expect(manifest.options).toMatchObject({ theme: 'flexoki', formats: ['html'], allowRawHtml: false, noScript: false, title: 'Manifest Report' });
    expect(manifest.outputs).toHaveLength(1);
    const htmlBytes = readFileSync(result.output);
    expect(manifest.outputs[0]).toMatchObject({
      format: 'html',
      path: 'report.html',
      bytes: htmlBytes.length,
      sha256: createHash('sha256').update(htmlBytes).digest('hex'),
    });
    expect(result.outputs[0].sha256).toBe(manifest.outputs[0].sha256);
    expect(readFileSync(result.manifestPath!, 'utf8')).toBe(`${JSON.stringify(manifest, null, 2)}\n`);
  });

  it('renders organization branding, an inlined logo, and a footer', async () => {
    writeFileSync(join(root, 'brand.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="10"></svg>');
    const input = join(root, 'brand.md');
    writeFileSync(input, '---\ntitle: Branded Report\norganization: Acme Research\nlogo: ./brand.svg\nfooter: Confidential · Acme Research\nversion: v4\n---\n\nBody.\n');
    const result = await buildReport({ input, out: join(root, 'brand-out', 'report.html') });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('class="report-logo"');
    expect(html).toContain('data:image/svg+xml;base64,');
    expect(html).toContain('alt="Acme Research"');
    expect(html).toContain('class="report-eyebrow report-organization">Acme Research</span>');
    expect(html).toContain('<footer class="report-footer">Confidential · Acme Research</footer>');

    const defaultFooter = join(root, 'default-footer.md');
    writeFileSync(defaultFooter, '---\ntitle: Provenance\nagent:\n  name: coding-agent\n  runId: run-9\nversion: v2\n---\n\nBody.\n');
    const provenance = await buildReport({ input: defaultFooter, out: join(root, 'provenance-out', 'report.html') });
    expect(readFileSync(provenance.output, 'utf8')).toContain('Generated by flowdoc · coding-agent (run-9) · v2');
  });

  it('blocks remote images and tightens CSP in offline mode', async () => {
    const input = join(root, 'offline.md');
    writeFileSync(input, '---\ntitle: Offline Report\n---\n\n![Remote picture](https://example.com/a.png)\n\n<img src="https://example.com/b.png" alt="Raw remote">\n');
    const online = await buildReport({ input, out: join(root, 'online', 'report.html') });
    expect(readFileSync(online.output, 'utf8')).toContain('https://example.com/a.png');

    const offline = await buildReport({ input, out: join(root, 'offline-out', 'report.html'), offline: true, manifest: true });
    const html = readFileSync(offline.output, 'utf8');
    expect(html).not.toContain('https://example.com/a.png');
    expect(html).not.toContain('https://example.com/b.png');
    expect(html).toContain('Remote picture');
    expect(html).toContain('Raw remote');
    expect(html).toContain("img-src data: blob: 'self' file:");
    expect(html).not.toContain('https: http:');
    const manifest = JSON.parse(readFileSync(offline.manifestPath!, 'utf8'));
    expect(manifest.options.offline).toBe(true);
  });

  it('inlines raw HTML local images and drops images outside the asset root', async () => {
    writeFileSync(join(root, 'raw-local.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    const input = join(root, 'raw-image.md');
    writeFileSync(input, '---\ntitle: Raw Images\n---\n\n<img src="./raw-local.svg" alt="Raw local">\n\n<img src="../outside-raw.svg" alt="Raw outside">\n');
    const result = await buildReport({ input, out: join(root, 'raw-images-out', 'report.html') });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('src="data:image/svg+xml;base64,');
    expect(html).toContain('alt="Raw local"');
    expect(html).toContain('Raw outside');
    expect(html).not.toContain('../outside-raw.svg');
  });

  it('uses the configured language for the HTML lang attribute', async () => {
    const input = join(root, 'lang.md');
    writeFileSync(input, '---\ntitle: 中文报告\nlang: zh-CN\n---\n\n内容。\n');
    const result = await buildReport({ input, out: join(root, 'lang-out', 'report.html'), manifest: true });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('<html lang="zh-CN"');
    const manifest = JSON.parse(readFileSync(result.manifestPath!, 'utf8'));
    expect(manifest.options.lang).toBe('zh-CN');
    expect(manifest.metadata.lang).toBe('zh-CN');
    const override = await buildReport({ input, out: join(root, 'lang-override', 'report.html'), lang: 'en-US' });
    expect(readFileSync(override.output, 'utf8')).toContain('<html lang="en-US"');
  });

  it('resolves source citations to numbered front matter sources', async () => {
    const input = join(root, 'sources.md');
    writeFileSync(input, '---\ntitle: Sourced Report\nsources:\n  - id: bench\n    title: Benchmark\n    href: https://example.com/bench\n  - id: logs\n    title: Logs\n---\n\nResults are in [@source:bench], see also [@src:logs].\n');
    const result = await buildReport({ input, out: join(root, 'sources-out', 'report.html') });
    const html = readFileSync(result.output, 'utf8');
    expect(html).toContain('<a class="xref xref-source" href="#source-bench">[1]</a>');
    expect(html).toContain('<a class="xref xref-source" href="#source-logs">[2]</a>');
    expect(html).toContain('<li id="source-bench"><span class="report-source-number">[1]</span> <a href="https://example.com/bench">Benchmark</a></li>');
    expect(html).toContain('<li id="source-logs"><span class="report-source-number">[2]</span> Logs</li>');
  });
});
