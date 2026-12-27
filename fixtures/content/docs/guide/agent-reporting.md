---
title: Agent reporting
description: Turn an agent-authored Markdown report into a self-contained HTML deliverable.
order: 6
---

flowdoc can render a single Markdown file into a self-contained report that an expert can open offline, forward, or print.

## Front matter

```yaml
title: 数据库迁移方案评估
description: 对三种迁移路径的风险与成本分析
agent:
  name: coding-agent
  model: sonnet-5
  runId: run-001
status: needs-review
audience: 架构评审组
version: v3
confidence: medium
generatedAt: 2026-12-27T10:00:00+08:00
review: true
sources:
  - title: Benchmark 原始结果
    href: ./benchmark.csv
```

## Render a report

```shell
flowdoc report ./report.md --out ./report.html
flowdoc report ./report.md --out ./report-out --format html,pdf,docx
flowdoc check ./report.md --json
flowdoc mcp
```

The report HTML inlines CSS, theme variables, local images, Mermaid SVG, and math; no external stylesheet or script files are required. Use `--manifest` to write a deterministic `<output-base>.manifest.json` containing the input and output SHA-256 hashes, report metadata, and resolved options. Reports with at least two H2/H3 headings get an automatic Contents navigation. The HTML includes a Content Security Policy meta tag and defaults to sanitizing raw HTML. Use `--no-script` for a strict offline handoff with no scripts and a `script-src 'none'` policy, and `--allow-raw-html` only when the source is fully trusted. PDF and DOCX versions can be generated from the same file and metadata.

## Templates and preview

```shell
flowdoc init --list
flowdoc init ./my-report --template status-report
flowdoc serve ./content --port 3000 --watch
```

`flowdoc init` scaffolds front matter and example report blocks. `flowdoc serve` builds the documentation site or a single report file and reloads connected browsers when files change.

## Review and approval

Set `review: true` in report front matter to add an Approve / Request changes form to the report. When the report is previewed with `flowdoc serve`, the reviewer's decision and comment are written to `<report>.review.json` next to the Markdown file, with a hash of the reviewed source. Standalone HTML reports download the same JSON payload instead. Agents can read the saved decision with the MCP `read_review` tool.

## Compare versions

Use `flowdoc diff` to show a reviewer what changed between two versions of a report:

```shell
flowdoc diff report.v1.md report.v2.md
flowdoc diff report.v1.md report.v2.md --out changes.html --theme classic-serif
flowdoc diff report.v1.md report.v2.md --json
```

The diff summarizes front matter metadata changes and added or removed report blocks, then shows numbered unified hunks for the content. `--out changes.html` renders a self-contained HTML page; the MCP `diff_reports` tool returns the same structured data to agents.

## Report blocks

:::status state="needs-decision"
等待架构评审组确认迁移窗口。
:::

:::summary
- 推荐方案 B，预计节省 32% 迁移时间
- 风险集中在旧数据校验，需要人工确认
:::

:::metrics
| 指标 | 当前值 | 变化 |
| --- | ---: | ---: |
| 测试通过率 | 98.4% | +1.2% |
| 平均响应时间 | 142ms | -18ms |
| 覆盖率 | 87% | +4.2% |
:::

:::actions
- [ ] @alice：确认迁移窗口
- [ ] @bob：复核备份恢复演练
- [x] @carol：完成压测报告
:::

:::decision owner="架构评审组"
是否批准在周六 02:00-04:00 执行迁移？
:::

## Details, evidence, and data tables

:::details title="Raw verification logs"
The hidden content is collapsed in the website and expanded in PDF/DOCX.
:::

:::evidence
- Benchmark run 001
- Review checklist
- Verification log
:::

:::datatable src="./benchmark.csv" title="Benchmark data"
:::

:::chart type="bar" src="./benchmark.csv" x="metric" y="current" title="Current metrics"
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

## Figures, tables, and cross-references

Numbered captions make long reports easier to navigate and let text refer to evidence precisely.

:::figure id="sample-illustration" caption="Sample illustration"
![Sample illustration](../images/markdown-sample.svg)
:::

:::table id="migration-options" caption="Migration option comparison"
| Option | Downtime | Cost |
| --- | --- | --- |
| A | High | Low |
| B | Low | Medium |
:::

See [@fig:sample-illustration] for the layout and [@tab:migration-options] for the trade-offs.

- `:::figure` wraps an image (or `src="..."` with optional `alt="..."`) and numbers it as `Figure N`.
- `:::table` wraps a Markdown table and numbers it as `Table N`.
- `id` is optional; without it a reference can use the number, such as `[@fig:2]`.
- `flowdoc check` flags unresolved references (`BROKEN_XREF`) and duplicate ids (`DUPLICATE_XREF`).
