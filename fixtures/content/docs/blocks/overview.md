---
title: Blocks overview
description: Understand blocks, plugins, the Block SDK, block kits, and solution packs in flowdoc.
order: 1
---

A **Block** is a reusable semantic content unit in a flowdoc document. Blocks let an author describe *what a section means* (status, summary, metrics, decision, risk, evidence, figure, chart…) and let flowdoc render it consistently across HTML, PDF, DOCX, and slides.

## Concept hierarchy

```mermaid
flowchart LR
  A["Block<br/>content unit"] --> B["Plugin<br/>code package"]
  B --> C["Block Kit<br/>curated blocks"]
  C --> D["Solution Pack<br/>scenario bundle"]
```

| Concept | Role | Status | Where to start |
| --- | --- | --- | --- |
| **Block** | Author-facing semantic unit written as `:::kind` with attributes and a render contract | Available: built-in report blocks + custom blocks | [Report blocks reference](./report-blocks.md) |
| **Plugin** | Developer-facing JavaScript package loaded with `--plugin`; currently registers one or more custom blocks | Available | [Block SDK and plugins](./sdk.md) |
| **Block SDK** | Contract, schema, helpers, preview, and testing conventions for authoring blocks and plugins | Minimal plugin contract available; richer SDK helpers/schema planned | [Block SDK and plugins](./sdk.md) |
| **Block Kit** | Curated official set of common high-value blocks distributed together | Pilot: `timeline`; built-in report blocks available today | [Block gallery](./gallery.md) |
| **Solution Pack** | Scenario bundle combining blocks/plugins, templates, theme, review conventions, agent guidance, and CI scripts | Planned | [Solution packs](./solution-packs.md) |
| **Registry / marketplace** | Static official block registry today; future discovery and distribution layer over plugins and packs | Static official registry + copy-in CLI available; marketplace future | [Block gallery](./gallery.md) |

Blocks vs plugins in one sentence: **a block is what the document uses; a plugin is the code package that supplies custom blocks.** Built-in blocks do not require a plugin.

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

- [Block gallery](./gallery.md)
- [Report blocks reference](./report-blocks.md)
- [Block SDK and plugins](./sdk.md)
- [Solution packs](./solution-packs.md)
- [Agent reporting](../agents/agent-reporting.md)
- [Examples and workflows](../agents/overview.md)
