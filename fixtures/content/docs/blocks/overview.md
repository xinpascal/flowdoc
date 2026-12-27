---
title: Blocks overview
description: Built-in report blocks, custom block plugins, and the Block SDK for reusable report components.
order: 1
---

Blocks are the reusable content units of a flowdoc report. They let an author describe **what a section means** (status, summary, metrics, decision, risk, evidence, figure, chart…), and let flowdoc render it consistently across HTML, PDF, DOCX, and slides.

## Two layers of blocks

| Layer | What it is | Where to start |
| --- | --- | --- |
| Built-in report blocks | `:::status`, `:::summary`, `:::metrics`, `:::actions`, `:::decision`, `:::details`, `:::evidence`, `:::datatable`, `:::chart`, `:::risk`, `:::figure`, `:::table`, and others built into flowdoc | [Report blocks reference](./report-blocks.md) |
| Custom block plugins (Block SDK) | Your own `:::kind` containers rendered with JavaScript, loaded with `--plugin` | [Custom block plugins](./custom-blocks.md) |

```mermaid
flowchart LR
  A["Markdown +<br/>:::block"] --> B["flowdoc report<br/>/ slides"]
  B --> C["HTML / PDF<br/>/ DOCX"]
  D["Custom block<br/>plugin"] --> B
```

## How blocks fit into a report

| Need | Recommended block / mechanism |
| --- | --- |
| Answer first, with status and KPI context | `:::status`, `:::summary`, `:::metrics` |
| Leave the reader with a clear next action | `:::actions`, `:::decision` |
| Present evidence, caveats, and supporting detail | `:::evidence`, `:::details`, `:::risk`, `:::assumption`, `:::limitation` |
| Show data and comparable numbers | `:::metrics`, `:::datatable`, `:::chart` (`bar`, `line`, `pie`, `progress`, `heatmap`) |
| Number, caption, and reference exhibits | `:::figure`, `:::table`, `[@fig:id]`, `[@tab:id]` |
| Cite front matter sources | `sources[].id` + `[@source:id]` |
| Add a domain-specific component | Custom block plugin |

## Design rules for reusable blocks

- **Semantic first** — use one clear block kind per purpose; avoid overloading generic HTML.
- **All targets** — HTML, PDF, and DOCX should have an intentional rendering or a clear fallback.
- **Theme-aware** — use CSS custom properties such as `--fg-primary`, `--fg-secondary`, `--panel`, `--line`, and `--accent` so blocks follow theme and light/dark mode.
- **Portable** — prefer inline SVG/CSS and local assets; respect `--offline`, `--asset-root`, and CSP defaults.
- **Validated** — attributes should have clear defaults and errors should be visible through `flowdoc check` and renderers.

## Related

- [Report blocks reference](./report-blocks.md)
- [Custom block plugins](./custom-blocks.md)
- [Agent reporting](../agents/agent-reporting.md)
- [Examples and workflows](../agents/overview.md)
