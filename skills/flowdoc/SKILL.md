---
name: flowdoc
description: Author, validate, render, review, and revise flowdoc reports, decision memos, status updates, incident postmortems, research briefs, and slide decks (single-file HTML, PDF, DOCX, and landscape PDF). Use when asked to create a report or presentation from Markdown, turn Markdown into HTML/PDF/DOCX, run a human review loop, compare report versions, scaffold a report template, or add a custom flowdoc block.
---

# flowdoc

Use flowdoc when work needs to become something a human can **read, review, approve, or archive**: a status report, decision memo, research brief, experiment report, incident postmortem, code review report, or slide deck.

## Quick routing

| User asks for | Start with | Details |
| --- | --- | --- |
| Report / memo / summary deliverable | Write `report.md`, then `flowdoc report` | [references/report-blocks.md](references/report-blocks.md) |
| Presentation / slide deck | Split Markdown with `---`, then `flowdoc slides` | [references/tools-and-review.md](references/tools-and-review.md) |
| Validate Markdown before delivery | `flowdoc check report.md --json` | Stable diagnostics, `--strict` |
| Human approval / feedback | Add `review: true`, run `flowdoc serve`, read `report.review.json` | Review loop below |
| Compare versions | `flowdoc diff old.md new.md` | Text, HTML, or JSON |
| Scaffold a report | `flowdoc init ./dir --template <name>` | Six templates available |
| Reusable custom block | `flowdoc block list` / `flowdoc block add` or `--plugin` | Block registry + Block SDK |
| Documentation website + PDF/DOCX | `flowdoc build ./content --out ./dist` | `--manifest`, `--offline`, `--theme` |

If flowdoc MCP tools are available (`flowdoc mcp`), prefer them for validation, rendering, preview, review reading, and diffing; use the CLI for scaffolding, block installation, and when MCP is not configured.

## Standard report workflow

1. **Author** `report.md` with YAML front matter and semantic report blocks.
2. **Validate** with `flowdoc check report.md --json` (add `--strict` to fail on warnings). Fix all errors before rendering.
3. **Render** deliverables:
   ```sh
   flowdoc report report.md --out report-out --format html,pdf,docx --manifest --json
   ```
4. **Present** (optional): split slides with `---` and render:
   ```sh
   flowdoc slides deck.md --out deck --format html,pdf --manifest
   ```
5. **Review**: start `flowdoc serve report.md --watch` when human approval is requested; read `report.review.json` or MCP `read_review`.
6. **Revise**: address the overall `comment` and every `sectionComments` entry; compare with `flowdoc diff old.md report.md --out changes.html`.

Do not claim a report is ready unless `check` returns `ok: true` and the render command reported success.

## Front matter essentials

```yaml
---
title: Migration assessment
description: Risk and cost comparison
agent:
  name: coding-agent
  model: sonnet-5
  runId: run-001
status: needs-review # draft | needs-review | needs-decision | approved | blocked
audience: Architecture review
version: v3
confidence: medium
generatedAt: 2026-12-27T10:00:00+08:00
lang: en
review: true
organization: Acme Research
logo: ./logo.svg
footer: Confidential ·
sources:
  - id: benchmark
    title: Benchmark results
    href: ./benchmark.csv
---
```

Use `sources[].id` with `[@source:id]` citations. Give figures/tables `id` + `caption` and cite with `[@fig:id]` / `[@tab:id]`.

## Report body rules

- Lead with `:::status` and `:::summary`; use `:::metrics`, `:::actions`, `:::decision`, `:::risk`, `:::assumption`, `:::limitation`, `:::evidence`, `:::details`.
- Put the requested decision in a `:::decision owner="..."` block.
- Use `:::datatable` / `:::chart` for data (`bar`, `line`, `pie`, `progress`, `heatmap`; data from CSV/TSV/JSON `src` or an inline Markdown table inside the block).
- Use `:::figure` / `:::table` for numbered exhibits.
- Keep raw HTML to safe formatting tags; it is sanitized by default. Never add `<script>` or event handlers.
- Prefer concise, evidence-backed sections over long narrative; put supporting detail in `:::details`.

See [references/report-blocks.md](references/report-blocks.md) for every block, chart, data source, figure/table, and citation syntax.

## Review loop

When `review: true` is set:

- Reviewer submits **Approve** or **Request changes**, an overall comment, and section-level comments.
- `flowdoc serve` writes `<report>.review.json` next to the source with `decision`, `reviewer`, `comment`, `sectionComments`, `reportHash`, `reviewedAt`, `savedAt`.
- `GET /__flowdoc/review` and MCP `read_review` return `currentHash` and `stale`: if `stale` is true, the Markdown changed after review — address changes and request a fresh review before proceeding.
- Static HTML reports download the same JSON payload when submitted.

Treat `approved` as a gate for the next action (merge, release, migration) only when `stale` is false and `reportHash`/manifest match the delivered artifact.

## Safety and delivery defaults

| Need | Option / behavior |
| --- | --- |
| Secrets in source | `--redact '<regex>'` (repeatable), `--redact-placeholder`; best-effort, also applies to front matter |
| Offline deliverable | `--offline` blocks remote images/logos and tightens CSP; `flowdoc check` warns `REMOTE_IMAGE` |
| Strict offline HTML | `--no-script` omits scripts/review form and emits `script-src 'none'` |
| Local assets outside report dir | `--asset-root <dir>`; default root is the Markdown file's directory |
| Trusted raw HTML | `--allow-raw-html` only for reviewed sources |
| Deterministic audit trail | `--manifest` writes input/output SHA-256 hashes and resolved options |
| CI gate | `flowdoc check --json --strict`; fail on errors or warnings |

Local plugins are trusted JavaScript: only load plugins you reviewed. Never write credentials, tokens, or patient/student-level data into report Markdown.

## MCP and library surfaces

- MCP tools: `check_report`, `render_report`, `render_slides`, `preview_report`, `stop_preview`, `list_templates`, `get_template`, `diff_reports`, `read_review`. Report/slide/check/preview tools accept either `path` or inline `markdown`.
- Library API (`@flowdoc/flowdoc`): `renderReport`, `checkReport`, `renderSlides`, `buildProject`, `diffReports`, `getTemplate`, `listTemplates`, `initProject`, `registerBlockPlugin`, `loadBlockPlugins`, `listRegistryBlocks`, `getRegistryBlock`, `addRegistryBlock`.

See [references/tools-and-review.md](references/tools-and-review.md) for commands, options, MCP inputs/outputs, templates, and block registry details.
