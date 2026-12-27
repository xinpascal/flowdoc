---
title: Report blocks
description: Reference and rendered examples for report blocks, data tables, charts, figures, and citations.
order: 2
---

Report blocks give agent-authored reports a consistent semantic structure across HTML, PDF, and DOCX. They are written as `:::kind` containers around normal Markdown.

## Block reference

| Block | Use it for | Rendering notes |
| --- | --- | --- |
| `:::status state="..."` | Current state / review gate | Cover pill and status band |
| `:::summary` | Executive conclusion first | Summary card; heading/panel in PDF/DOCX |
| `:::metrics` | KPI table | Metric cards in HTML; table in PDF/DOCX |
| `:::actions` | Task list with `- [ ]` / `- [x]` | Checkboxes in HTML; task list in PDF/DOCX |
| `:::decision owner="..."` | Explicit decision requested | Decision card |
| `:::details title="..."` | Supporting detail | Collapsible in HTML; expanded in PDF/DOCX |
| `:::evidence` | Verification links or list | Evidence section |
| `:::datatable src="..."` | Sortable table from CSV/TSV/JSON or inline Markdown table | Sortable HTML table |
| `:::chart type="..."` | Inline SVG chart from data source or inline table | Rasterized in DOCX |
| `:::risk` / `:::assumption` / `:::limitation` | Semantic callouts | Callout in HTML/PDF/DOCX |
| `:::figure` / `:::table` | Numbered captioned exhibit | Numbered caption + anchor |

## Status, summary, metrics, actions, and decision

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

| Chart `type` | Best for |
| --- | --- |
| `bar` | Comparing values across categories |
| `line` | Trends over ordered categories/time |
| `pie` | Part-to-whole with a small number of positive values |
| `progress` | Completion or percentage bars per row |
| `heatmap` | Matrix of values with the first column as row labels and remaining numeric columns as cells |

| Data source | Syntax | Notes |
| --- | --- | --- |
| External file | `src="./benchmark.csv"` | CSV, TSV, or JSON relative to the Markdown file and inside the asset root |
| Inline chart table | Markdown table inside `:::chart` | Same column rules as `src`; `width` / `height` set the SVG size |
| Sortable table | Markdown table inside `:::datatable` | Renders as a sortable HTML table |

## Risk, assumption, and limitation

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

| Syntax | Behavior |
| --- | --- |
| `:::figure id="..." caption="..."` | Wraps an image (or `src="..."` with optional `alt="..."`) and numbers it `Figure N` |
| `:::table id="..." caption="..."` | Wraps a Markdown table and numbers it `Table N` |
| `[@fig:id]` / `[@tab:id]` | Links to the figure/table; without an explicit `id`, use the number such as `[@fig:2]` |
| `[@source:id]` / `[@src:id]` | Links to the numbered Sources entry and, in slides, to the Sources slide |
| `flowdoc check` | Flags unresolved refs as `BROKEN_XREF`, duplicate ids as `DUPLICATE_XREF`, duplicate source ids/unsafe source URLs, and `--strict` fails on warnings |

## Sources and citations

Front matter `sources` entries can define an `id`, `title`, and `href`:

```yaml
sources:
  - id: benchmark
    title: Benchmark 原始结果
    href: ./benchmark.csv
```

Cite them in the body with `[@source:id]` or `[@src:id]` to render `[1]` links to the numbered Sources section/slide. Unsafe source URLs are rendered as plain text and flagged by `flowdoc check`.

## Related

- [Agent reporting](../agents/agent-reporting.md) — workflow, front matter, review, and delivery options.
- [Agent integration](../agents/agent-integration.md) — MCP tools, templates, and output manifests.
- [Solution packs](./solution-packs.md) — planned scenario bundles built on blocks and templates.
