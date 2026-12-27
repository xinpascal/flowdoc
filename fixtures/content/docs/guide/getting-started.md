---
title: Getting started
description: Create your first documentation site.
order: 1
---

`flowdoc` is a Node.js command-line tool that reads a directory of Markdown files and generates a website, PDF, and DOCX from the same source.

## Requirements

- Node.js 22 or newer.
- Google Chrome or Chromium for PDF and DOCX generation. Set `CHROME` to the browser executable if it is not in a standard location, or install Playwright's Chromium with `npx playwright install chromium`.
- Web output and SVG diagram rendering have no runtime dependencies.

Mermaid diagrams are rendered with the [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele) npm package. It is installed automatically by `npm install`; a local Pele checkout is not required.

## Install and use

The npm package is [`@flowdoc/flowdoc`](https://www.npmjs.com/package/@flowdoc/flowdoc); the executable it provides is named `flowdoc`.

Run it directly with npx:

```shell
npx @flowdoc/flowdoc build ./content --out ./dist
```

Or install it globally so `flowdoc` is on your PATH:

```shell
npm install -g @flowdoc/flowdoc
flowdoc --help
flowdoc build ./content --out ./dist
```

### From source

Install dependencies and build the CLI from the repository:

```shell
npm install
npm run build
node dist/cli.js build ./content --out ./dist
```

Link the local binary for regular local use:

```shell
npm link
flowdoc --help
flowdoc build ./content --out ./dist
```

Skip the TypeScript build during development:

```shell
npm run dev -- build fixtures/content --out fixtures/out
```

## Content layout

A content directory looks like this:

```text
content/
  docs.config.json
  pages/
    index.md
  docs/
    guide/
      getting-started.md
      configuration.md
    markdown/
      syntax.md
      extensions.md
    mermaid/
      support.md
    images/
      diagram.png
```

- `docs.config.json` is optional site configuration.
- `pages/index.md` is the optional home page. If it is missing, `docs/index.md` is used instead.
- All other Markdown files under `docs/` become documentation pages. If there is no `docs/` directory, Markdown files directly under the input directory are used.
- Subdirectories become sidebar sections. For example, `docs/guide/` appears under **Guide**.
- Non-Markdown files such as images are copied to the web output preserving relative paths.
- Files and folders whose names start with `.` or `_` are ignored.

## Front matter

Each Markdown file can start with YAML front matter:

```yaml
---
title: Getting started
description: Create your first documentation site.
order: 1
---

## Install
...
```

- `title` sets the page title and sidebar label. It defaults to the first `#` heading, then the filename.
- `description` is shown under the page title and on the PDF/DOCX cover.
- `order` controls ordering within the same directory (lower first; default `1000`).

## Build pipeline

Running `flowdoc build` performs these steps:

1. Parse Markdown, front matter, math, and extension syntax.
2. Render Mermaid diagrams with Pele.
3. Write the static website, PDF, and DOCX for the selected formats.
4. Copy images and other local assets into the web output.

```mermaid
sequenceDiagram
  participant User
  participant CLI
  participant Pele
  User->>CLI: flowdoc build content
  CLI->>Pele: render Mermaid source
  Pele-->>CLI: SVG
  CLI-->>User: web, PDF, DOCX
```

## Development workflow

Inside the flowdoc repository:

```shell
npm run typecheck      # strict TypeScript check
npm test               # run Vitest suites
npm run build          # compile TypeScript to dist/
npm run dev -- build fixtures/content --out fixtures/out
```

The repository layout is:

```text
flowdoc/
  src/          TypeScript source for parsing, rendering, and CLI
  assets/       Browser CSS/JS assets and Playground runtime
  fixtures/     Example documentation site
  tests/        Vitest suites
```

## Next steps

- Configure titles, themes, and options in [Configuration](./configuration.md).
- Learn about each output format in [Outputs](./outputs.md).
- Explore [Markdown syntax](../markdown/syntax.md) and [Markdown extensions](../markdown/extensions.md).
