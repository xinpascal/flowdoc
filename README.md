# docs-cli

Convert a directory of Markdown documentation into:

- a static documentation website inspired by the Pele website (sidebar navigation, page TOC, code highlighting, light/dark theme toggle)
- a PDF with a cover, table of contents, page numbers, and vector Mermaid diagrams
- a DOCX with a Word table of contents (with page numbers), styled headings, tables, code blocks, and rasterized Mermaid diagrams

Mermaid fenced blocks are rendered with [Pele](https://github.com/obsidianmd/pele). In this workspace `pele` is linked from the sibling checkout (`file:../pele`) so the diagrams use the same renderer and website theme rules as the Pele site.

## Install and build

```sh
npm install
npm run build
node dist/cli.js build <content-dir> --out <out-dir>
```

During development:

```sh
npm run dev -- build fixtures/content --out fixtures/out
```

PDF and DOCX generation need Chrome/Chromium. The CLI checks common Chrome locations, or set `CHROME` to the browser executable. You can also install Playwright's Chromium with `npx playwright install chromium`.

## Input layout

A content directory can look like Pele's `website/src/content`:

```text
content/
  docs.config.json         Optional: { "title": "My Docs" }
  pages/index.md           Optional home page
  docs/
    api.md
    theming.md
    guide/
      getting-started.md
```

If there is no `docs/` folder, Markdown files directly under the input directory are used. Without `pages/index.md`, `docs/index.md` is used as the home page.

Markdown front matter:

```yaml
---
title: API
description: Functions and options provided by the tool.
order: 2
---
```

- `title` defaults to the first `#` heading, then the filename.
- `description` is shown under the page title and on the PDF/DOCX cover.
- `order` controls navigation order within the same directory (lower first; default `1000`).
- Subdirectories become sidebar sections.
- Links to other `.md` files are rewritten to the generated `.html` pages.

Supported Markdown: GFM (tables, strikethrough, task lists), headings, lists, block quotes, links, images, inline code, fenced code blocks, and `mermaid` fenced blocks.

## Outputs

### Static website

`--format web` writes `<slug>.html` pages, `index.html` for the home page, and `assets/site.css` + `assets/site.js`.

Features:

- responsive sidebar navigation with the current page's heading TOC
- light/dark/system theme toggle (saved in `localStorage`)
- syntax highlighting for Mermaid, TypeScript/JavaScript, shell, CSS, and XML
- copy buttons on code blocks
- inline Pele SVG diagrams
- previous/next page links

Local non-Markdown files (images, etc.) in the content directory are copied to the output preserving relative paths.

### PDF

`--format pdf` renders a print HTML document through headless Chromium to `<out>/docs.pdf` (change the name with `--name`).

- cover page
- table of contents page with clickable links to documents and `##` sections
- PDF outline/bookmarks from the headings
- page numbers in the footer
- Mermaid diagrams are inline SVG, so they stay sharp

### DOCX

`--format docx` writes `<out>/docs.docx` using the `docx` library.

- Mermaid diagrams are rendered by Pele to SVG, rasterized to PNG in Chromium at 2x, and embedded as images
- Word TOC field with estimated page numbers (pre-populated using `docx/layout`; Word can update it further)
- headings, paragraphs, inline styles, lists, tables, block quotes, code blocks, links, and images
- footer page numbers (`current / total`)

## CLI options

```text
docs-cli build <input> [options]

  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: all)
  --title <title>        Site/document title
  --name <name>          Base name for PDF/DOCX files (default: docs)
  -h, --help             Show help
```

## Tests

```sh
npm test
```

## Notes and limitations

- PDF printed table-of-contents page has clickable links rather than printed page numbers; page numbers are in the footer and PDF outline. Exact printed page numbers in the TOC would require a paged-media layout pass (for example Paged.js).
- Local images in the web output keep their relative URLs. In PDF/DOCX they are resolved relative to the Markdown file.
- DOCX internal links between pages are rendered as plain text; the TOC field is hyperlinked.
