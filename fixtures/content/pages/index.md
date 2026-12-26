---
title: Introduction
description: A small documentation site generated from Markdown.
---

This site was generated from the `content/` directory by `docs-cli`.

## Quick start

1. Write Markdown files under `docs/`.
2. Run the CLI to generate a static website, a PDF, and a DOCX file.

```ts
import { render } from 'pele';

const { svg } = render(`flowchart LR
  A[Markdown] --> B[SVG]`);
```

> Everything here is generated from plain Markdown.

See the [API](./api.md) for options, or read the [guide](./guide/getting-started.md).
