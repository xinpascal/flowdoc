---
title: Agent integration
description: End-to-end workflow for agents that author, validate, render, and revise flowdoc reports.
order: 7
---

This page describes the full agent loop: author Markdown, validate it, render deliverables, collect human review feedback, and compare revisions.

## Workflow

1. **Author** a Markdown report with YAML front matter (`title`, `status`, `agent`, `version`, `sources`, optional `lang`, `review: true`, branding fields).
2. **Validate** with `flowdoc check report.md --json` and fix every error; warnings point to missing alt text, remote images, unsafe raw HTML, or metadata issues, and `--strict` treats warnings as failures.
3. **Render** a self-contained HTML report plus optional PDF/DOCX and manifest with `flowdoc report`.
4. **Collect feedback** with `flowdoc serve report.md` (review JSON saved next to the source; stale reviews are flagged after edits) or by reading the downloaded review JSON.
5. **Revise and compare** with `flowdoc diff previous.md current.md --out changes.html`, then present with `flowdoc slides`.

```shell
flowdoc check ./report.md --json
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json
flowdoc serve ./report.md --port 3000 --watch
flowdoc diff ./report.v1.md ./report.md --out ./changes.html
flowdoc slides ./deck.md --out ./deck --format html,pdf
```

## MCP tools

Run `flowdoc mcp` as a stdio MCP server:

```json
{
  "mcpServers": {
    "flowdoc": {
      "command": "npx",
      "args": ["-y", "@flowdoc/flowdoc", "mcp"]
    }
  }
}
```

Available tools:

- `check_report` — validate a Markdown file, content directory, or inline `markdown` string
- `render_report` — render HTML/PDF/DOCX from `path` or inline `markdown`, with optional theme, title, `allowRawHtml`, `noScript`, `manifest`, `redact`, and `offline`
- `render_slides` — render a Markdown deck from `path` or inline `markdown` to self-contained HTML and/or landscape PDF
- `preview_report` — start a local preview server for a report, content directory, or inline `markdown` and return its URL
- `stop_preview` — stop one preview server by URL, or all previews
- `list_templates` — list report templates
- `get_template` — read a template's `report.md`, README, and sample data
- `diff_reports` — compare two report versions structurally
- `read_review` — read the saved human review JSON (including `sectionComments`, `currentHash`, and `stale`)

## Copyable agent instructions

The repository includes [`docs/agent-instructions.md`](https://github.com/xinpascal/flowdoc/blob/master/docs/agent-instructions.md) as a ready-to-paste `AGENTS.md` / skill snippet. Recommended rules for any agent:

- Prefer report blocks (`:::summary`, `:::status`, `:::metrics`, `:::actions`, `:::decision`, `:::risk`, `:::assumption`, `:::limitation`, `:::evidence`, `:::details`) over free-form prose for key conclusions.
- Give figures, tables, and front matter sources stable `id`s and reference them with `[@fig:id]`, `[@tab:id]`, and `[@source:id]`.
- Keep raw HTML to safe formatting tags or rely on default sanitization; avoid `<script>` and event handlers.
- Run `flowdoc check --json` after every edit and do not render with unresolved errors.
- Include `review: true` when human approval is needed, then read `report.review.json` or use `read_review` and address each `sectionComments` item; re-request review if `stale` is true.
- For sensitive reports, use `--redact`, `--offline`, and `--asset-root`; use `--no-script` for strict offline handoff.

## Outputs

`flowdoc report` produces:

- `report.html` — single-file HTML with inlined CSS/JS/assets, table of contents, theme presets/toggle, CSP meta, and optional review form
- `report.pdf` — print layout generated from the same HTML
- `report.docx` — Word document with styled headings, TOC, embedded diagrams/images, and footer provenance
- `report.manifest.json` — optional deterministic manifest when `--manifest` is passed, with input/output SHA-256 hashes and resolved options

`flowdoc slides` produces `slides.html` and/or landscape `slides.pdf` (with `slides.manifest.json` when `--manifest` is passed). `flowdoc build --manifest` writes `manifest.json` for the docs site, and `flowdoc report --json` / `render_report` MCP calls return outputs with `bytes` and `sha256`.

## Templates

`flowdoc init ./my-report --template <name>` scaffolds a working report:

- `status-report` — progress updates and stakeholder asks
- `decision-memo` — options, trade-offs, and a required decision
- `research-report` — research question, evidence, findings, and next steps
- `experiment-report` — hypothesis, method, chart/table results, limitations, and rollout decision
- `code-review-report` — findings, verification, risks, and required fixes
- `incident-postmortem` — timeline, root cause, and owned follow-up actions
