---
title: Heading numbering
description: Number document titles and headings automatically and exclude selected headings.
order: 5
---

Enable automatic numbering with `"headingNumbers": true` in `docs.config.json` or with `--heading-numbers` on the command line.

## Numbering rules

- Each document title becomes a top-level chapter: `1`, `2`, `3`, ...
- Markdown headings are numbered by depth: `1.1`, `1.1.1`, and so on.
- Numbers are applied to PDF output (including the table of contents and bookmarks) and DOCX headings. Website HTML headings and sidebars remain unnumbered.
- Markdown headings follow the document order determined by directories, `order`, and slugs.

Example source:

```markdown
## Intro

### Detail

## Next
```

If this is the second document in the build, it renders as:

```text
2   Document title
2.1 Intro
2.1.1 Detail
2.2 Next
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
