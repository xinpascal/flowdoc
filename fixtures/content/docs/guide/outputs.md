---
title: Outputs
description: Details about the static website, PDF, and DOCX output formats.
order: 3
---

The same Markdown source can be built into three formats. Use `--format web,pdf,docx` to choose which ones to generate.

Download this documentation site in other formats:

:file[docs.pdf](../docs.pdf)

:file[docs.docx](../docs.docx)

## Static website

`--format web` writes HTML pages and an `assets/` directory:

- responsive sidebar navigation with page sections and active-page table of contents
- light, dark, and system color modes with a row of theme-preset dots
- syntax highlighting for code blocks and copy buttons
- Mermaid diagrams rendered as inline Pele SVG
- LaTeX math typeset with Temml
- previous/next page pagination
- optional [Playground](#playground) with `--playground` or `"playground": true`

The website is fully static and works from any file server.

## PDF


`--format pdf` renders a print document through headless Chromium to `<out>/docs.pdf`:

- cover page with the site title and subtitle
- clickable table of contents on its own page
- PDF outline/bookmarks generated from document headings
- footer page numbers
- A4 pages with print-friendly margins and `printBackground` enabled
- inline SVG Mermaid diagrams and embedded images
- LaTeX equations and table/tab layouts adapted for print

The PDF uses the light palette of the selected theme.

## DOCX


`--format docx` writes `<out>/docs.docx` using the `docx` library:

- title page content and a Word table of contents field
- headings with theme-aware fonts, colors, and Material heading decorations
- paragraphs, lists, task lists, tables with full grid borders, block quotes, admonitions, tabs, code blocks, links, and images
- Mermaid diagrams rasterized to high-resolution PNG and embedded as images
- LaTeX equations rasterized and embedded as images
- footer page numbers in `current / total` format
- light palette of the selected theme

Word can update the table of contents field when the document is opened.

## Heading numbering

Enable automatic numbering with `"headingNumbers": true` in `docs.config.json` or with `--heading-numbers` on the command line.

### Numbering rules

- When documents live in top-level sections (for example `docs/guide/` and `docs/reference/`), each section becomes a top-level number: `1 Guide`, `2 Reference`, and so on.
- Each document title inside a section is numbered under its section: `1.1 Getting started`, `1.2 Configuration`, ...; Markdown headings continue the hierarchy: `1.1.1 Requirements`, `1.1.1.1 Detail`.
- Documents outside top-level sections keep flat top-level chapter numbers (`1`, `2`, ...) and headings `1.1`, `1.1.1`, ...
- Numbers are applied to PDF output (including the section/document table of contents and bookmarks) and DOCX headings (sections as Heading 1, document titles as Heading 2). Website HTML headings, sidebars, and sections remain unnumbered.
- Markdown headings follow the document order determined by `sectionOrder`, directories, `order`, and slugs. Mark documents as `unnumbered: true` to exclude them without consuming a number (for example a landing page or preface).

Example source:

```markdown
## Intro

### Detail

## Next
```

If this is the second document in a section numbered `1`, it renders as:

```text
1.2 Document title
1.2.1 Intro
1.2.1.1 Detail
1.2.2 Next
```

### Excluding headings

Append `<!-- no-number -->` or `{#no-number}` to a heading to keep it unnumbered:

```markdown
## Appendix <!-- no-number -->

### Subheading
```

The marked heading and its subheadings keep no numbers, and they do not advance the counters for following headings:

```text
1.2 Next
Appendix
  Subheading
1.3 End
```

### Enable from code

The CLI and `docs.config.json` set numbering for an entire build. When using the library API, pass `headingNumbers: true` to `loadSite(input, title, theme, headingNumbers)` or `headingNumbers: true` in `buildProject` options. See [Configuration](./configuration.md) for command-line and config examples.

## Shifting heading levels

Use `--shift-heading-level-by=N` (or `"shiftHeadingLevelBy": N` in `docs.config.json`) to shift Markdown heading levels by a positive or negative integer, similar to Pandoc:

- `--shift-heading-level-by=-1`: level 2 headings become level 1, level 3 become level 2, and so on. Good for Markdown/HTML documents that use a level-1 heading for the document title and level-2+ headings for sections.
- `--shift-heading-level-by=1`: level 1 headings become level 2, etc. Level 6 headings stay at level 6.
- Headings cannot have a level below 1: a heading that would shift below level 1 becomes a regular paragraph.
- **Exception:** with a shift of `-N`, a level-N heading at the beginning of the document replaces the metadata (`title`) and is removed from the body. For example, with `-1`, a leading `# Title` becomes the document title.
- The option applies to `flowdoc build`, `report`, `slides`, `serve`, `check`, MCP tools, and library APIs.

```shell
flowdoc build ./content --out ./dist --shift-heading-level-by=-1
flowdoc report ./report.md --out ./report.html --shift-heading-level-by=1
```

## Mermaid and math

Mermaid fenced blocks are rendered with [`@flowdoc/pele`](https://github.com/xinpascal/pele), a published Pele fork:

```mermaid
flowchart TD
  A[Markdown] --> B{Mermaid?}
  B -- Yes --> C[Pele SVG]
  B -- No --> D[Code block]
  C --> E[PNG in DOCX]
  C --> F[SVG in PDF]
```

- Invalid Mermaid blocks show an inline error in web/PDF and a styled error block in DOCX instead of failing the whole build.
- Inline math uses `$...$`; display math uses `$$...$$`. See [LaTeX math](../markdown/syntax.md#latex-math) for examples.

## Playground

With `--playground` or `"playground": true`, web builds also write `playground.html` and the Pele browser bundle.

- Edit Mermaid source on the left and see the Pele SVG preview on the right.
- Samples are collected automatically from all Mermaid blocks in the documentation.
- Every diagram in the site gets an **Open in Playground** link.
- The preview follows the site's light/dark mode and theme presets.
- Copy the source or SVG, or download a standalone SVG file.

The Playground is entirely client-side and does not affect PDF or DOCX output.

## Build manifest

With `--manifest`, `flowdoc build` writes `<out>/manifest.json` listing every input file and generated output file with `bytes` and `sha256`, plus the resolved build options. The manifest is deterministic and excludes itself, so it can be used to verify deployments or detect stale artifacts.

## Notes and limitations

- PDF table-of-contents entries are clickable links; printed page numbers are shown in the footer and PDF outline.
- DOCX internal links between pages are rendered as plain text; the DOCX table of contents field is hyperlinked.
- PDF and DOCX generation require Chrome/Chromium.
- Local images in web output keep their relative URLs; PDF and DOCX resolve them relative to the source Markdown file.
- Custom heading IDs apply across web, PDF, and DOCX. Heading numbering applies to PDF and DOCX output (sections, documents, and headings); website HTML headings remain unnumbered.
