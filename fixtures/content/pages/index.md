---
title: Introduction
description: Turn a Markdown content directory into a static website, PDF, and DOCX.
unnumbered: true
---

`flowdoc` converts a directory of Markdown files into a static documentation website, a print-ready PDF, and a styled Word document. Diagrams are rendered with [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele), a Pele fork, and the same source can be published to all three formats.

## What you get

- **Static website** — responsive sidebar navigation, page table of contents, light/dark mode, built-in themes, code highlighting, copy buttons, and optional Pele Playground.
- **PDF** — cover page, clickable table of contents, PDF bookmarks, page numbers, vector Mermaid diagrams, and LaTeX math.
- **DOCX** — Word table of contents, theme-styled headings and tables, embedded Mermaid diagrams as PNG, math equations, and footer page numbers.
- **Markdown** — GitHub Flavored Markdown, LaTeX math, heading numbering, custom heading IDs, `[TOC]`, admonitions, tabs, badges, highlighting changes, sub/superscript, and Mermaid diagrams.

## Quick start

```shell
npx @flowdoc/flowdoc build ./content --out ./dist
```

Enable the interactive Playground and automatic heading numbering when needed:

```shell
npx @flowdoc/flowdoc build ./content --out ./dist --playground --heading-numbers
```

## Built for Agent-to-Human reporting

flowdoc is designed to become the presentation layer for AI-native agents: an agent finishes research, analysis, an experiment, or a code change, writes structured Markdown, and flowdoc turns it into something an expert can read, review, and act on.

- **Reports** — `flowdoc report` builds one self-contained HTML file plus PDF/DOCX from a single Markdown file, with report metadata, status, summary, metrics, decisions, evidence, charts, numbered figures/tables, sources, branding, and review/approval forms.
- **Presentations** — `flowdoc slides` turns `---`-separated Markdown into a self-contained HTML deck and 16:9 PDF.
- **Validation** — `flowdoc check --json` returns stable diagnostic codes and hints so agents can fix their own output; `--strict` treats warnings as failures.
- **Review loop** — `flowdoc serve` saves reviewer decisions and section comments to JSON; `flowdoc diff` shows what changed between versions; MCP tools cover validate, render, preview, diff, templates, and review.
- **Safety by default** — raw HTML sanitization, unsafe URL blocking, CSP, `--offline`, source redaction, local asset root restrictions, and deterministic manifests.

See [Agent reporting](./agents/agent-reporting.md), [Report blocks](./blocks/report-blocks.md), [Agent integration](./agents/agent-integration.md), the packaged agent skill (`flowdoc skill install`), and the copyable [`AGENTS.md` snippet](https://github.com/xinpascal/flowdoc/blob/master/docs/agent-instructions.md).

## Explore the docs

- [Getting started](./guide/getting-started.md) — install, content layout, and your first build.
- [Configuration](./guide/configuration.md) — `docs.config.json`, CLI options, and front matter.
- [Outputs](./guide/outputs.md) — what each output format supports.
- [Themes](./guide/themes.md) — built-in themes and custom theme files.
- [Markdown syntax](./markdown/syntax.md) — standard Markdown, GFM, code blocks, images, and math.
- [Markdown extensions](./markdown/extensions.md) — non-standard syntax added by flowdoc.
- [Mermaid support](./mermaid/support.md) — examples for every supported Mermaid diagram type.
- [Examples and workflows](./agents/overview.md) — embedding flowdoc in simple and complex agent loops.
- [Blocks overview](./blocks/overview.md) — blocks, plugins, Block SDK, and solution-pack concepts.
- [Block gallery](./blocks/gallery.md) — preview and copy-in usage for official registry blocks.
- [Agent reporting](./agents/agent-reporting.md) — overall workflow, front matter, branding, slides, review, and safety options.
- [Report blocks](./blocks/report-blocks.md) — reference and rendered examples for blocks, charts, figures, and citations.
- [Agent integration](./agents/agent-integration.md) — end-to-end agent workflow, MCP tools, templates, and output manifests.

> The site you are reading is generated from the `fixtures/content` directory by `flowdoc` itself.
