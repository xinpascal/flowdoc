---
title: Introduction
description: Turn Markdown into documentation sites, reports, presentations, PDF, and DOCX — with a workflow built for AI agents and human review.
unnumbered: true
---

**flowdoc** is a Markdown publishing tool and the human-facing report layer for AI agents. Write structured Markdown once and turn it into a documentation website, self-contained HTML report, presentation deck, PDF, or DOCX. Mermaid diagrams are rendered with [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele), a fork of Pele.

```mermaid
flowchart LR
  A["Markdown<br/>source"] --> B["flowdoc"]
  B --> C["Site · PDF · DOCX"]
  B --> D["Reports<br/>and slides"]
  D --> E["Review and<br/>approval"]
```

## What you can build

| Output | Command | Highlights |
| --- | --- | --- |
| Documentation website | `flowdoc build ./content` | Sidebar sections, page TOC, themes, code highlighting, Playground |
| PDF / DOCX | `flowdoc build ./content --format pdf,docx` | Cover, bookmarks/Word TOC, heading numbering, Mermaid, LaTeX math |
| Single-file report | `flowdoc report ./report.md` | Offline HTML + PDF/DOCX, report blocks, charts, branding, review form |
| Presentation deck | `flowdoc slides ./deck.md` | Keyboard-navigable HTML deck and 16:9 landscape PDF |
| Report diff | `flowdoc diff old.md new.md` | Metadata, report-block, and line-level changes |

## Quick start

```shell
# Documentation site + PDF + DOCX
npx @flowdoc/flowdoc build ./content --out ./dist

# Single report and slides
npx @flowdoc/flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest
npx @flowdoc/flowdoc slides ./deck.md --out ./deck-out --format html,pdf

# Validate before delivery
npx @flowdoc/flowdoc check ./report.md --json --strict
```

## Built for Agent-to-Human reporting

An agent finishes research, analysis, an experiment, or a code change, writes structured Markdown, and flowdoc turns the result into something an expert can read, review, and act on.

| Stage | What flowdoc provides | Start here |
| --- | --- | --- |
| Author | Front matter metadata, semantic report blocks, charts, numbered figures/tables, source citations | [Agent reporting](./agents/agent-reporting.md) |
| Validate | Stable diagnostics and hints via `flowdoc check --json`; `--strict` fails on warnings | [Agent integration](./agents/agent-integration.md) |
| Deliver | Self-contained HTML, matching PDF/DOCX, slide decks, deterministic manifests with SHA-256 hashes | [Report blocks](./blocks/report-blocks.md) |
| Review | Human approval forms, section comments, stale-review detection, `review.json` | [Review workflow](./agents/agent-reporting.md#review-and-approval) |
| Iterate | Version diff, reusable blocks, copy-in registry, templates, custom plugins | [Block gallery](./blocks/gallery.md) |
| Embed | Packaged Agent Skill, MCP server, copyable `AGENTS.md`, and TypeScript library API | [Agent integration](./agents/agent-integration.md) |

Safety defaults include raw HTML sanitization, unsafe URL downgrade, CSP, `--offline`, `--redact`, local asset root restriction, and `--no-script` for strict offline handoff.

## Core concepts

| Layer | Role | Learn more |
| --- | --- | --- |
| **Blocks** | Semantic content units in Markdown (`:::metrics`, `:::decision`, `:::chart`, …) | [Blocks overview](./blocks/overview.md) |
| **Plugins** | JavaScript packages that register custom blocks via `--plugin` / Block SDK | [Block SDK and plugins](./blocks/sdk.md) |
| **Templates** | Ready-to-edit report structures scaffolded by `flowdoc init` | [Templates](./agents/agent-integration.md#templates) |
| **Themes** | Light/dark palettes, runtime theme dots, custom themes and embedded fonts | [Themes](./guide/themes.md) |
| **Agent surfaces** | Skill for workflow guidance, MCP for runtime tools, library API for code | [Agent integration](./agents/agent-integration.md) |

## Explore the docs

| Section | Pages |
| --- | --- |
| **Guide** | [Getting started](./guide/getting-started.md) · [Configuration](./guide/configuration.md) · [Outputs & heading numbering](./guide/outputs.md) · [Themes](./guide/themes.md) |
| **Markdown** | [Markdown syntax](./markdown/syntax.md) · [Extensions](./markdown/extensions.md) |
| **Mermaid** | [Mermaid support](./mermaid/support.md) |
| **Blocks** | [Blocks overview](./blocks/overview.md) · [Report blocks](./blocks/report-blocks.md) · [Block SDK and plugins](./blocks/sdk.md) · [Block gallery](./blocks/gallery.md) · [Solution packs](./blocks/solution-packs.md) |
| **Agents** | [Agent reporting](./agents/agent-reporting.md) · [Agent integration](./agents/agent-integration.md) · [Examples and workflows](./agents/overview.md) · [Simple web app loop](./agents/simple-web-app-loop.md) · [AI-native SDLC](./agents/ai-native-sdlc.md) · [Scenarios](./agents/scenarios.md) |

> This site is generated from the `fixtures/content` directory by `flowdoc` itself. See the [agent instructions](https://github.com/xinpascal/flowdoc/blob/master/docs/agent-instructions.md) for a copyable `AGENTS.md` snippet.
