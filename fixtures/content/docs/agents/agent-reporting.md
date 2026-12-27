---
title: Agent reporting
description: Turn an agent-authored Markdown report into a self-contained HTML deliverable.
order: 1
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
lang: zh-CN
organization: Acme Research
logo: ./logo.svg
footer: Confidential · Acme Research
review: true
sources:
  - id: benchmark
    title: Benchmark 原始结果
    href: ./benchmark.csv
```

| Field | Purpose | Where it appears |
| --- | --- | --- |
| `title`, `description` | Report title and subtitle | Cover `<h1>`, HTML `<title>`, PDF/DOCX cover |
| `status` | `draft`, `needs-review`, `needs-decision`, `approved`, `blocked` | Cover status pill, DOCX status band |
| `agent` | `name`, `model`, `runId` | Cover metadata and default provenance footer |
| `audience`, `version`, `confidence`, `generatedAt` | Report context and provenance | Cover metadata and manifest |
| `lang` | HTML language code such as `zh-CN` | HTML `lang` attribute (also `--lang`) |
| `organization`, `logo`, `footer` | Branding | Cover and footer (see [Branding and footer](#branding-and-footer)) |
| `review` | Enables the review form | Report HTML and `<report>.review.json` |
| `sources` | List of `id` / `title` / `href` entries | Numbered Sources section/slide and `[@source:id]` citations |

## Render a report

```shell
flowdoc report ./report.md --out ./report.html
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json
flowdoc report ./report.md --out ./report.html --offline --redact 'sk-[A-Za-z0-9]+'
flowdoc check ./report.md --json --strict
flowdoc mcp
```

| Capability | Behavior |
| --- | --- |
| Single-file HTML | Inlines CSS, theme variables, local images, Mermaid SVG, and math; no external stylesheet or script files required |
| Navigation | Automatic Contents box in HTML; Word TOC field in DOCX when there are at least two H2/H3 headings; PDF bookmarks from headings |
| Theme | All presets bundled; theme dots and light/dark/system toggle in the top-right corner; `--theme` selects the initial preset |
| Security defaults | CSP meta, raw HTML sanitization, unsafe URL downgrade, local asset root restriction; `flowdoc check` reports `UNSAFE_URL` / `UNSAFE_RAW_HTML` |
| Manifest | `--manifest` writes `<output-base>.manifest.json` with input/output SHA-256 hashes, metadata, and resolved options; `--json` prints outputs with hashes |
| Strict offline handoff | `--no-script` omits scripts and the review form and emits `script-src 'none'`; `--allow-raw-html` is only for fully trusted sources |

PDF and DOCX versions are generated from the same file and metadata.

## Slides

The same report Markdown can become a presentation deck. `flowdoc slides` splits content on `---` horizontal rules; a front matter `title` adds a cover slide:

```shell
flowdoc slides ./deck.md --out ./deck.html
flowdoc slides ./deck.md --out ./deck-out --format html,pdf --theme material-blue
```

| Output | Behavior |
| --- | --- |
| `slides.html` | Self-contained, theme-aware deck with arrow/Space/PageUp/PageDown/Home/End navigation, `F` fullscreen, progress bar, slide counter, theme dots, and light/dark toggle |
| `slides.pdf` | One 16:9 landscape page per slide |
| Content support | Report blocks, Mermaid diagrams, math, local images, and inline Markdown table charts work in slides |
| Sources | Front matter `sources` add an automatic Sources slide; `[@source:id]` citations link to it |
| Manifest | `--manifest` writes a JSON manifest with deck metadata, options, slide count, and output hashes |

## Custom block plugins

Custom `:::kind` containers can be added with `--plugin ./plugins/callout.mjs` (available on `build`, `report`, `slides`, `serve`, `check`, and `mcp`):

| Plugin API / behavior | Description |
| --- | --- |
| `name` | Container name, e.g. `callout` for `:::callout`; unique, must not conflict with built-ins |
| `label` | Optional fallback label/heading used in DOCX |
| `renderHtml(ctx)` | Returns trusted HTML for HTML/PDF/slides; receives `attrs`, `childrenHtml`, `doc`, `escapeHtml` |
| Markdown body | Parsed normally, so links are checked and figures/xrefs/sources still work inside |
| DOCX fallback | Renders `label` or `attrs.title` followed by the block body |

## Templates and preview

```shell
flowdoc init --list
flowdoc init ./my-report --template status-report
flowdoc serve ./content --port 3000 --watch
flowdoc serve ./report.md --port 3000 --open
```

| Command / option | Behavior |
| --- | --- |
| `flowdoc init --list` | Lists templates and their descriptions |
| `flowdoc init <dir> --template <name>` | Copies `report.md`, `README.md`, and sample data; see the [template table](./agent-integration.md#templates) |
| `flowdoc serve <input>` | Builds a content directory or single report and live-reloads connected browsers on changes |
| `--open` | Opens the preview URL in the default browser |
| `--offline`, `--lang`, `--redact`, `--asset-root` | Mirror the corresponding `report` / `build` options so previews match delivered output |

## Branding and footer

| Field / option | HTML / PDF | DOCX |
| --- | --- | --- |
| `organization` | Organization eyebrow on the cover | Organization line on the cover |
| `logo` | Local image inlined as data URL on the cover (remote URL allowed online) | Embedded cover image from local file |
| `footer` | End-of-report footer and PDF page footer | Page footer text above page numbers |
| No `footer` set | Default provenance: `Generated by flowdoc · Agent (run) · Version` | Same provenance line |
| `lang` / `--lang` | Sets the HTML `lang` attribute | Metadata remains text-driven |

## Asset root

| Case | Default root | Behavior outside root |
| --- | --- | --- |
| `flowdoc build` | Content input directory | Reported as missing; not inlined |
| `flowdoc report` / `flowdoc slides` | Directory containing the Markdown file | `check` reports `MISSING_IMAGE` / `MISSING_DATA`; alt text shown instead of remote/local path |
| Raw HTML `<img>` | Same as Markdown images | Inlined when inside the root; alt text when outside |
| Override | `--asset-root <dir>` | Widens the trusted root (for example a monorepo root) |

## Offline mode

| Command | Effect of `--offline` / `"offline": true` |
| --- | --- |
| `flowdoc build --offline` | Web/PDF replace remote Markdown and raw-HTML images with alt text; local images still work |
| `flowdoc report --offline` | Remote images and remote logos are omitted; CSP `img-src` loses HTTP(S); manifest records `offline: true` |
| `flowdoc slides --offline` | Same remote-image blocking for deck HTML/PDF |
| `flowdoc check` | Warns about remote images with `REMOTE_IMAGE`; use `--strict` to fail on warnings |

## Redacting sensitive content

| Option | Behavior |
| --- | --- |
| `--redact '<regex>'` | Repeatable; replaces matches in Markdown body and front matter metadata before parsing/rendering |
| `--redact-placeholder <text>` | Replacement text; default `[REDACTED]` |
| Scope | `flowdoc report`, `flowdoc slides`, `flowdoc serve`; recorded in report manifest options |
| Limitation | Best-effort only — avoid writing secrets into source files in the first place |

## Review and approval

Set `review: true` in report front matter to add an Approve / Request changes form and section-level **Comment** buttons to the report.

```mermaid
flowchart LR
  A[Agent writes report] --> B[flowdoc serve --open]
  B --> C[Reviewer submits decision and section comments]
  C --> D[report.review.json]
  D --> E[Agent reads read_review]
  E --> F{stale?}
  F -- yes --> B
  F -- no --> G[Revise report]
  G --> A
```

| Review field / endpoint | Meaning |
| --- | --- |
| `decision` | `approved` or `changes-requested` |
| `reviewer`, `comment` | Reviewer name and overall comment |
| `sectionComments` | Array of `{ section, headingId, comment }` from heading-level **Comment** buttons |
| `reportHash` | SHA-256 of the reviewed Markdown source |
| `reviewedAt`, `savedAt` | Reviewer submission time and save time |
| `GET /__flowdoc/review` | Returns the saved review plus `currentHash` and `stale` (true when the Markdown changed since review) |
| `stale` | Also returned by MCP `read_review`; the preview shows an "out of date" warning on reload |

Under `flowdoc serve`, the review is saved next to the Markdown source; a standalone HTML report downloads the same JSON payload instead.

## Compare versions

Use `flowdoc diff` to show a reviewer what changed between two versions of a report:

```shell
flowdoc diff report.v1.md report.v2.md
flowdoc diff report.v1.md report.v2.md --out changes.html --theme classic-serif
flowdoc diff report.v1.md report.v2.md --json
```

| Output | Contents / use |
| --- | --- |
| Default text | Metadata changes, added/removed report blocks, and numbered unified hunks |
| `--out changes.html` | Self-contained, theme-aware HTML diff page with color-coded rows |
| `--out changes.json` or `--json` | Structured `metadata`, `stats`, `blocks`, numbered `hunks`, and `identical` |
| MCP `diff_reports` | Returns the same structured diff data |

The HTML diff page bundles theme presets and the top-right theme controls like reports and slides.

## Report blocks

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

`flowdoc check` also validates report `logo` paths/metadata types and warns on remote images.
