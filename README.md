# flowdoc

Convert a directory of Markdown documentation into:

- a static documentation website inspired by the Pele website (sidebar navigation, page TOC, code highlighting, light/dark theme toggle)
- a PDF with a cover, table of contents, page numbers, and vector Mermaid diagrams
- a DOCX with a Word table of contents (with page numbers), styled headings, tables, code blocks, and rasterized Mermaid diagrams

Mermaid fenced blocks are rendered with [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele), a Pele fork published from [xinpascal/pele](https://github.com/xinpascal/pele), so diagrams use the same renderer and website theme rules as the Pele site.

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
  docs.config.json         Optional: { "title": "My Docs", "theme": "material-blue" }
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

## Themes

Every theme defines both a light and a dark palette; the website theme toggle switches between them (and follows the system preference by default). The static website bundles **all preset themes plus any custom theme** and shows a row of theme dots in the sidebar and mobile header (each dot is a solid circle filled with its theme's primary foreground), so readers can switch themes on the page without rebuilding. Each Material theme has its own heading decoration (filled blocks, full-width underlines, centered titles with full-width solid or gradient lines running through the middle behind a title mask, offset shadows, or outlined badges); Flexoki and Classic Serif keep plain headings. The theme specified in `docs.config.json` or `--theme` is the default; a reader's choice is saved in `localStorage`. PDF and DOCX output use the default theme's light palette.

### Presets

- `flexoki` (default)
- `classic-serif` (Flexoki-style warm paper palette with Times-family fonts for formal documents)
- `material-blue`
- `material-indigo`
- `material-green`
- `material-deep-orange`
- `material-pink`
- `material-purple`

Select a preset in `docs.config.json`:

```json
{
  "title": "My Docs",
  "theme": "material-blue"
}
```

Or override it on the command line:

```sh
flowdoc build ./content --out ./dist --theme material-teal
```

### Custom themes

Create a JSON theme file (or pass the object directly as `theme` in `docs.config.json`). Start from a preset with `extends`, then override site colors, syntax colors, diagram colors, or fonts for `light` and/or `dark`:

```json
{
  "extends": "material-blue",
  "name": "my-brand",
  "fontSans": "Georgia, serif",
  "light": {
    "ink": "#ffffff",
    "panel": "#f5f5f5",
    "accent": "#205ea6",
    "syntax": { "red": "#af3029" },
    "diagram": {
      "bg": "#ffffff",
      "border": "#1f1f1f",
      "series": ["#af3029", "#bc5215", "#ad8301", "#66800b", "#24837b", "#205ea6", "#5e409d", "#a02f6f"]
    }
  },
  "dark": {
    "ink": "#100f0f",
    "panel": "#1c1b1a",
    "accent": "#4385be",
    "diagram": { "border": "#6f6e69" }
  }
}
```

Then reference the file from `docs.config.json`:

```json
{ "theme": "./my-theme.json" }
```

or with `--theme ./my-theme.json`.

Supported palette keys:

- Site: `ink`, `panel`, `line`, `lineHover`, `lineActive`, `faint`, `muted`, `foreground` (primary foreground: titles and headings; presets use a vivid theme color), `foregroundSecondary` (secondary foreground: body text and other content; presets use neutral black/white/gray), `accent`, `selection`
- Legacy aliases are still accepted: `paper` maps to `foreground`, `body` maps to `foregroundSecondary`
- `syntax`: `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `magenta`, `muted`, `comment`
- `diagram`: `bg`, `fg`, `fgOnLight`, `fgOnDark`, `muted`, `line`, `surface`, `surfaceAlt`, `border`, `accent`, `critical`, `series` (array of 8 colors), `divider`, `cardBorder`
- Typography: `fontSans`, `fontMono`


## Playground

Enable the static Mermaid playground with `--playground` or `"playground": true` in `docs.config.json`. The web build then writes `playground.html` plus `assets/playground.js`, `assets/playground.css`, and Pele's browser bundle `assets/pele.global.js`.

- Edit Mermaid source on the left and see the Pele SVG live on the right.
- Samples are collected from all Mermaid diagrams in the docs; every diagram in the site also gets an **Open in Playground** link.
- The preview follows the site's light/dark mode and theme presets; copy the source or SVG, or download the SVG.
- The playground is entirely client-side and does not affect PDF/DOCX output.

## Markdown extensions

In addition to GitHub Flavored Markdown, LaTeX math, and Mermaid blocks, flowdoc supports several popular Markdown extensions across HTML, PDF, and DOCX:

- **Admonitions**: container blocks (GitHub Alerts `> [!NOTE]` are also supported for compatibility):
  ```markdown
  :::note
  Useful information.
  :::

  :::tip Custom title
  Containers also support custom titles.
  :::
  ```
  Supported kinds: `note`, `tip`, `important`, `warning`, `caution`.
- **Tabs / code groups**:
  ````markdown
  :::tabs
  === npm
  ```shell
  npm install
  ```
  === pnpm
  ```shell
  pnpm add
  ```
  :::
  ````
  The website shows tabs interactively; PDF and DOCX show every tab's content.
- **Code block titles and line highlighting**: add a title and line ranges in the fence info string:
  ````markdown
  ```ts title="example.ts" {2,4-6}
  const a = 1;
  const b = 2;
  ```
  ````
- **Table of contents directive**: put `[TOC]` (or `[[toc]]`) on its own line to render a local table of contents.
- **Custom heading IDs**: append `{#custom-id}` to a heading; it becomes the anchor ID used by links, sidebars, and PDF/DOCX TOCs.
- **Badges**: use inline `:badge[ext]` badges in text or headings; badges in headings also appear in the sidebar, `[TOC]`, PDF, and DOCX tables of contents.
- **Highlighting changes**: CriticMarkup-style inline markup: `{--deleted--}` (red, strikethrough), `{++added++}` (green, underline), `{~~old~>new~~}` (red strikethrough to green underline), and `{==highlighted==}` (yellow background).
- **Subscript & superscript**: `H~2~O` for subscript and `A^T^A` for superscript.

## Heading numbering

Enable automatic numbering with `"headingNumbers": true` in `docs.config.json` or `--heading-numbers` on the command line. Document titles become top-level chapters (`1`, `2`, ...) and Markdown headings are numbered by depth (`1.1`, `1.1.1`, ...) across the website, PDF (including the TOC and bookmarks), and DOCX.

To exclude a heading from numbering, append `<!-- no-number -->` or `{#no-number}` to it:

```markdown
## Appendix <!-- no-number -->

### Subheading
```

The marked heading and its subheadings keep no numbers and do not advance the counters of following headings.

Supported Markdown: headings, emphasis, strikethrough, inline code, links, images, lists, task lists, block quotes, tables, fenced code blocks, raw HTML, LaTeX math (`$...$` and `$$...$$`), `mermaid` fenced blocks, admonitions, tabs, code block titles/line highlighting, `[TOC]`, and custom heading IDs.

The `fixtures/content` directory is a complete example documentation site:

- `pages/index.md` — home page and overview
- `docs/guide/` — getting started, configuration, outputs, themes, and heading numbering
- `docs/markdown/syntax.md` — standard headings, formatting, links, lists, tables, images, code blocks, and LaTeX math
- `docs/markdown/extensions.md` — non-standard extensions with rendered examples and source
- `docs/mermaid/support.md` — examples for every Mermaid diagram type supported by Pele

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
- headings, paragraphs, inline styles, lists, tables, block quotes, code blocks, links, images, and LaTeX equations
- footer page numbers (`current / total`)

## CLI options

```text
flowdoc build <input> [options]

  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: all)
  --title <title>        Site/document title
  --name <name>          Base name for PDF/DOCX files (default: docs)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --heading-numbers      Number headings automatically
  --playground           Generate a static Mermaid playground page (web output)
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
