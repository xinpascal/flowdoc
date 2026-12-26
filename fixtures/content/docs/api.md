---
title: API
description: Functions and options provided by the tool.
order: 2
---

The `docs-cli` command has one subcommand.

| Command | Description |
| --- | --- |
| `docs-cli build <input>` | Build the site and documents |
| `--format web,pdf,docx` | Choose output formats |
| `--out <dir>` | Choose the output directory |

## Options

Options can be combined in any order.

```shell
docs-cli build ./content --out ./dist --format web,pdf,docx
```

## Diagram rendering

Mermaid fenced blocks are rendered with [Pele](https://github.com/obsidianmd/pele).

```mermaid
flowchart TD
  A[Markdown] --> B{Mermaid?}
  B -- Yes --> C[Pele SVG]
  B -- No --> D[Code block]
  C --> E[PNG in DOCX]
  C --> F[SVG in PDF]
```
