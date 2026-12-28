# flowdoc

**flowdoc** turns Markdown into polished deliverables for people: a static documentation website, a single-file report, a presentation deck, PDF, and DOCX — all from one source.

It is designed for both manual documentation publishing and **Agent-to-Human reporting**: an AI agent writes structured Markdown, flowdoc validates it, renders it, and helps collect human review and approval.

Mermaid diagrams are rendered with [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele), a published fork of [Pele](https://github.com/obsidianmd/pele) maintained at [xinpascal/pele](https://github.com/xinpascal/pele).

📖 **Documentation:** [https://xinpascal.github.io/flowdoc/](https://xinpascal.github.io/flowdoc/)

## What you can build

| Deliverable | Command | Highlights |
| --- | --- | --- |
| Documentation website | `flowdoc build ./content --out ./dist` | Sidebar navigation, page TOC, themes, code highlighting, optional Mermaid Playground |
| PDF | `flowdoc build ... --format pdf` | Cover, clickable TOC, headings/sections, bookmarks, Mermaid SVG, LaTeX math |
| DOCX | `flowdoc build ... --format docx` | Word TOC, themed headings, tables, images, Mermaid/math as PNG |
| Single-file report | `flowdoc report report.md` | Offline HTML + optional PDF/DOCX, report blocks, charts, review/approval form |
| Presentation deck | `flowdoc slides deck.md` | Keyboard-navigable HTML deck and 16:9 landscape PDF |
| Version diff | `flowdoc diff old.md new.md` | Metadata, report-block, and line-level changes as text/HTML/JSON |

Other capabilities:

- **Report blocks & charts** — status, summary, metrics, actions, decision, details, evidence, risk/assumption/limitation, figures/tables with cross-references, sources citations, datatables, and inline SVG charts (`bar`, `line`, `pie`, `progress`, `heatmap`)
- **Agent integration** — stable diagnostics (`check --json`), manifests with SHA-256 hashes, live review workflow, MCP server, packaged Agent Skill, and copy-in block registry
- **Themes** — eight light/dark presets, runtime theme dots, brand fields, custom themes with embedded fonts
- **Safety defaults** — raw HTML sanitization, unsafe URL blocking, CSP, offline mode, source redaction, local asset root restriction

## Requirements

- Node.js 22 or newer
- Google Chrome or Chromium for PDF/DOCX generation (set `CHROME` if needed, or run `npx playwright install chromium`)

## Install

```sh
# Run directly
npx @flowdoc/flowdoc --version

# Or install globally
npm install -g @flowdoc/flowdoc
flowdoc --version
```

## Quick start

```sh
# Documentation website + PDF + DOCX
flowdoc build ./content --out ./dist

# Website only with a theme
flowdoc build ./content --out ./dist --format web --theme classic-serif

# Single report (HTML, PDF, DOCX, deterministic manifest)
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json

# Slides
flowdoc slides ./deck.md --out ./deck-out --format html,pdf

# Validate Markdown (CI/agent friendly)
flowdoc check ./report.md --json --strict
```

Run `flowdoc --help` for all commands and options.

## Content layout and configuration

```text
content/
  docs.config.json
  pages/index.md       # optional home page (or docs/index.md)
  docs/
    guide/*.md
    markdown/*.md
    images/*
```

- Markdown under `docs/` becomes pages; top-level folders become sidebar sections.
- `docs.config.json` (optional) supports `title`, `theme`, `headingNumbers`, `playground`, `sectionOrder`, `lang`, `offline`, `allowRawHtml`, and `plugins`.
- Front matter supports `title`, `description`, `order`, and `unnumbered`; report pages support additional metadata and branding fields.
- Non-Markdown assets are copied into web output with relative paths preserved.

See [Configuration](https://xinpascal.github.io/flowdoc/guide/configuration.html) and [Outputs](https://xinpascal.github.io/flowdoc/guide/outputs.html) for complete references, including heading numbering.

## Reports and review workflow

`flowdoc report` turns one Markdown file into a self-contained HTML report (plus PDF/DOCX). Start with front matter, semantic report blocks, then validate and render:

```sh
flowdoc check ./report.md --json --strict
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest
```

```markdown
---
title: Migration assessment
status: needs-review # draft | needs-review | needs-decision | approved | blocked
agent: { name: coding-agent, model: sonnet-5, runId: run-001 }
audience: Architecture review
version: v3
review: true
sources:
  - id: benchmark
    title: Benchmark results
    href: ./benchmark.csv
---

:::status state="needs-decision"
Waiting for approval of the migration window.
:::

:::summary
- Recommended option B; main risk is legacy data validation.
:::

:::metrics
| Metric | Value | Change |
| --- | ---: | ---: |
| Coverage | 87% | +4.2% |
:::

:::decision owner="Architecture review"
Approve migration on Saturday?
:::

See [@source:benchmark].
```

- Enable `review: true` to add review forms and section comments. `flowdoc serve report.md` saves `<report>.review.json` with decisions, comments, source hash, and stale detection.
- Useful flags: `--offline`, `--no-script`, `--redact '<regex>'`, `--asset-root <dir>`, `--theme`, `--lang`, `--manifest`, `--json`.
- Compare revisions with `flowdoc diff old.md new.md --out changes.html`.

Deep dives:

- [Agent reporting](https://xinpascal.github.io/flowdoc/agents/agent-reporting.html)
- [Report blocks reference](https://xinpascal.github.io/flowdoc/blocks/report-blocks.html)
- [Agent integration & MCP](https://xinpascal.github.io/flowdoc/agents/agent-integration.html)
- [Examples and scenarios](https://xinpascal.github.io/flowdoc/agents/scenarios.html)

## Blocks, registry, and plugins

- **Built-in report blocks** cover status, summary, metrics, actions, decisions, details, evidence, risks, data tables, charts, figures, tables, and timelines/gallery.
- **Block registry**: `flowdoc block list`, `flowdoc block show timeline`, `flowdoc block add timeline --out ./blocks/timeline` copy reusable block source into your project.
- **Block SDK / plugins**: pass `--plugin ./plugins/callout.mjs` to `build`, `report`, `slides`, `serve`, `check`, or `mcp`; project builds can list plugins in `docs.config.json`:

```json
{ "plugins": ["./blocks/timeline/block.mjs"] }
```

See [Blocks overview](https://xinpascal.github.io/flowdoc/blocks/overview.html), [Block SDK and plugins](https://xinpascal.github.io/flowdoc/blocks/sdk.html), and [Block gallery](https://xinpascal.github.io/flowdoc/blocks/gallery.html).

## Agent integration: skill and MCP

| Surface | Purpose |
| --- | --- |
| Agent Skill | Procedural guidance for authoring, validating, reviewing, and delivering reports |
| MCP server | Runtime tools for check, render, slides, preview, templates, diff, and review |
| `AGENTS.md` snippet | Lightweight project rules in [`docs/agent-instructions.md`](docs/agent-instructions.md) |
| Library API | Programmatic embedding with TypeScript declarations |

```sh
flowdoc skill install              # install skill to .claude/skills/flowdoc
flowdoc mcp                        # start stdio MCP server
```

```json
{
  "mcpServers": {
    "flowdoc": { "command": "flowdoc", "args": ["mcp"] }
  }
}
```

MCP tools: `check_report`, `render_report`, `render_slides`, `preview_report`, `stop_preview`, `list_templates`, `get_template`, `diff_reports`, `read_review`. Report tools accept `path` or inline `markdown`.

## Library API

```js
import { checkReport, renderReport, renderSlides, buildProject, diffReports } from '@flowdoc/flowdoc';

const result = await renderReport('./report.md', {
  out: './report-out',
  formats: ['html', 'pdf', 'docx'],
  manifest: true,
});
const diagnostics = checkReport('./report.md');
const diff = diffReports('./report.v1.md', './report.md');
```

Also exported: `buildReport`, `buildSlides`, `renderMarkdownHtml`, `parseDocFile`, `sanitizeRawHtml`, block registry helpers, templates (`listTemplates`, `getTemplate`, `initProject`), and plugin/skill helpers. Helpers accept a path or `{ markdown }`.

## Themes

Presets: `flexoki` (default), `classic-serif`, `material-blue`, `material-indigo`, `material-green`, `material-deep-orange`, `material-pink`, `material-purple`.

Select with `--theme <name>` or in `docs.config.json`. Custom themes can extend a preset, override light/dark palette/syntax/diagram tokens, set fonts, and embed local font files. Reports, diff pages, and slides bundle theme presets with a runtime picker. See [Themes](https://xinpascal.github.io/flowdoc/guide/themes.html).

## Markdown and Mermaid

Standard Markdown, GFM tables/task lists, footnotes, raw HTML (sanitized by default), and LaTeX math (`$...$`, `$$...$$`). Extensions include admonitions, tabs, badges, critic markup, sub/superscript, file cards, heading numbering, `[TOC]`, custom heading IDs, and `:::gallery`.

Use `--shift-heading-level-by=N` (or `shiftHeadingLevelBy` in `docs.config.json`) to shift heading levels like Pandoc; with a negative shift, a leading level-N heading becomes the document title. Mermaid fenced blocks are rendered by `@flowdoc/pele`; see [Mermaid support](https://xinpascal.github.io/flowdoc/mermaid/support.html) and [Markdown extensions](https://xinpascal.github.io/flowdoc/markdown/extensions.html).

## Development

```sh
npm install
npm run typecheck          # strict TypeScript check
npm test                   # Vitest suite
npm run build              # compile dist/
node dist/cli.js build fixtures/content --out fixtures/out
```

Project layout: `src/` TypeScript source, `assets/` CSS/JS, `fixtures/` example docs, `templates/` report templates, `blocks/` official block sources, `registry/` static block registry, `skills/` packaged Agent Skill, `tests/` Vitest suites.

Design notes: [Agent Report design draft](docs/design/agent-report.md) and [agent instructions](docs/agent-instructions.md).
