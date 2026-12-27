---
title: Heading numbering
description: Number document titles and headings automatically and exclude selected headings.
order: 5
---

Enable automatic numbering with `"headingNumbers": true` in `docs.config.json` or with `--heading-numbers` on the command line.

## Numbering rules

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

## Excluding headings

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

## Enable from code

The CLI and `docs.config.json` set numbering for an entire build. When using the library API, pass `headingNumbers: true` to `loadSite(input, title, theme, headingNumbers)` or `headingNumbers: true` in `buildProject` options. See [Configuration](./configuration.md) for command-line and config examples.
