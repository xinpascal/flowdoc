---
title: Introduction
description: Turn a Markdown content directory into a static website, PDF, and DOCX.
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
npx @flowdoc/npx @flowdoc/flowdoc build ./content --out ./dist --playground --heading-numbers
```

## Explore the docs

- [Getting started](./guide/getting-started.md) — install, content layout, and your first build.
- [Configuration](./guide/configuration.md) — `docs.config.json`, CLI options, and front matter.
- [Outputs](./guide/outputs.md) — what each output format supports.
- [Themes](./guide/themes.md) — built-in themes and custom theme files.
- [Markdown syntax](./markdown/syntax.md) — standard Markdown, GFM, code blocks, images, and math.
- [Markdown extensions](./markdown/extensions.md) — non-standard syntax added by flowdoc.
- [Mermaid support](./mermaid/support.md) — examples for every supported Mermaid diagram type.

> The site you are reading is generated from the `fixtures/content` directory by `flowdoc` itself.
