---
title: Agent reporting
description: Turn an agent-authored Markdown report into a self-contained HTML deliverable.
order: 1
---

`flowdoc report` turns one Markdown file into a self-contained HTML report (plus optional PDF and DOCX). It is designed for the moment an agent finishes research, analysis, an experiment, or a code change and needs to explain the result to a human expert.

## The overall idea

The workflow separates **what the agent says** from **how it is presented**:

1. **Report metadata** lives in YAML front matter: title, status, agent/run ID, audience, version, confidence, sources, branding, and whether review is enabled.
2. **The report body** is normal Markdown plus semantic report blocks (`:::summary`, `:::metrics`, `:::decision`, and so on) so conclusions, evidence, risks, and actions have a consistent visual language.
3. **One Markdown source** renders to consistent HTML, PDF, and DOCX outputs; `flowdoc slides` reuses the same source for a presentation deck.
4. **Validation and review close the loop**: `flowdoc check --json` catches broken content before rendering, `flowdoc serve` collects human decisions and section comments, and `flowdoc diff` shows what changed between versions.

```mermaid
flowchart LR
  A["Metadata +<br/>Markdown"] --> B["Report blocks<br/>+ content"]
  B --> C["flowdoc report"]
  C --> D["HTML / PDF / DOCX"]
  B --> E["flowdoc slides"]
  E --> F["Deck HTML / PDF"]
```

| Stage | What happens | Where to look |
| --- | --- | --- |
| Plan | Decide the conclusion, status, metrics, risks, and asks | [Report blocks](./report-blocks.md) |
| Author | Add front matter and write the body | [Front matter](#front-matter) |
| Validate | Catch broken links, data, Mermaid, math, or metadata | [Agent integration](./agent-integration.md) |
| Render | Produce single-file HTML, PDF, DOCX, and optional manifest | [Quick start](#quick-start) |
| Present | Turn the same material into a slide deck | [Slides](#slides) |
| Review & revise | Collect human approval/comments and compare versions | [Review and approval](#review-and-approval) |
| Deliver safely | Redact secrets, block remote images, or restrict local assets | [Safety and delivery options](#safety-and-delivery-options) |

## Quick start

```shell
flowdoc check ./report.md --json
flowdoc report ./report.md --out ./report.html
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json
```

| Capability | Behavior |
| --- | --- |
| Single-file HTML | Inlines CSS, theme variables, local images, Mermaid SVG, and math; no external stylesheet or script files required |
| Navigation | Automatic Contents box in HTML; Word TOC field in DOCX when there are at least two H2/H3 headings; PDF bookmarks from headings |
| Theme | All presets bundled; theme dots and light/dark/system toggle in the top-right corner; `--theme` selects the initial preset |
| Manifest | `--manifest` writes `<output-base>.manifest.json` with input/output SHA-256 hashes, metadata, and resolved options; `--json` prints outputs with hashes |

PDF and DOCX versions are generated from the same file and metadata.

## Front matter

```yaml
---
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
---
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

## Writing the report body

Use report blocks instead of free-form prose for key conclusions. Each block renders semantically in HTML, PDF, and DOCX; see [Report blocks](./report-blocks.md) for the full reference and rendered examples.

| Block | Use it for |
| --- | --- |
| `:::status state="..."` | Current state / review gate |
| `:::summary` | Executive conclusion first |
| `:::metrics` | KPI table |
| `:::actions` | Task list with `- [ ]` / `- [x]` |
| `:::decision owner="..."` | Explicit decision requested |
| `:::details title="..."` | Supporting detail |
| `:::evidence` | Verification links or list |
| `:::datatable` / `:::chart` | Sortable tables and inline SVG charts (`bar`, `line`, `pie`, `progress`, `heatmap`) |
| `:::risk` / `:::assumption` / `:::limitation` | Semantic callouts |
| `:::figure` / `:::table` | Numbered captioned exhibits |

Number figures/tables with `id` + `caption` and reference them with `[@fig:id]` / `[@tab:id]`; cite front matter sources with `[@source:id]` (or `[@src:id]`). `flowdoc check` flags unresolved references, duplicate ids, duplicate source ids, and unsafe source URLs.

## Branding and footer

| Field / option | HTML / PDF | DOCX |
| --- | --- | --- |
| `organization` | Organization eyebrow on the cover | Organization line on the cover |
| `logo` | Local image inlined as data URL on the cover (remote URL allowed online) | Embedded cover image from local file |
| `footer` | End-of-report footer and PDF page footer | Page footer text above page numbers |
| No `footer` set | Default provenance: `Generated by flowdoc · Agent (run) · Version` | Same provenance line |
| `lang` / `--lang` | Sets the HTML `lang` attribute | Metadata remains text-driven |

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

## Safety and delivery options

| Option | Effect |
| --- | --- |
| `--manifest` | Writes deterministic `<output-base>.manifest.json` with input/output SHA-256 hashes, metadata, and resolved options |
| `--no-script` | Omits scripts and the review form and emits a strict `script-src 'none'` CSP |
| `--offline` / `"offline": true` | Replaces remote Markdown/raw-HTML images and logos with alt text; CSP `img-src` loses HTTP(S); `build`, `report`, `slides` supported |
| `--redact '<regex>'` / `--redact-placeholder` | Replace matches in Markdown body and front matter before parsing/rendering (default `[REDACTED]`; best-effort, reported in manifest) |
| `--asset-root <dir>` | Local images, logos, and data sources must stay inside the content directory (`build`) or Markdown file directory (`report` / `slides`); outside paths are treated as missing |
| `--allow-raw-html` | Trust raw HTML in Markdown; by default raw HTML is sanitized and unsafe markup is removed |
| `--lang <code>` | Sets the HTML `lang` attribute |
| `--plugin <file>` | Loads a custom block plugin module (repeatable) |

Security defaults: report HTML includes a CSP meta tag, sanitizes raw HTML, downgrades unsafe link/image schemes (`javascript:`, `vbscript:`, `data:text/html`) to plain labels, and `flowdoc check` reports `UNSAFE_URL` / `UNSAFE_RAW_HTML` / `REMOTE_IMAGE`.

## Review and approval

Set `review: true` in report front matter to add an Approve / Request changes form and section-level **Comment** buttons to the report.

```mermaid
flowchart LR
  A["Write<br/>report"] --> B["Serve &<br/>review"]
  B --> C["Reviewer<br/>submits form"]
  C --> D["Agent reads<br/>review & revises"]
  D --> A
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

## Next steps

- [Report blocks](./report-blocks.md) — full block reference, charts, data tables, figures, and source citations.
- [Agent integration](./agent-integration.md) — end-to-end workflow, MCP tools, outputs, and templates.
