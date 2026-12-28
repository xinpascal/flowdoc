---
title: Configuration
description: Configure flowdoc with docs.config.json, CLI options, and front matter.
order: 2
---

Most settings are optional. Use `docs.config.json` for site-wide defaults and command-line flags for per-build overrides.

## Configuration file

Add `docs.config.json` at the root of the content directory:

```json
{
  "title": "My Docs",
  "theme": "material-blue",
  "headingNumbers": true,
  "playground": true
}
```

| Key | Type | Description |
| --- | --- | --- |
| `title` | string | Site title used in the website header, PDF/DOCX cover, and document metadata. Defaults to the content folder name. |
| `theme` | string or object | Theme preset name, path to a JSON theme file, or inline custom theme object. Defaults to `flexoki`. |
| `headingNumbers` | boolean | Number document titles and headings automatically in PDF and DOCX output. Defaults to `false`. |
| `playground` | boolean | Generate the static Mermaid Playground page in web output. Defaults to `false`. |
| `allowRawHtml` | boolean | Trust raw HTML in Markdown and skip sanitization/warnings. Defaults to `false`. |
| `offline` | boolean | Block remote images in web/PDF output (replace with alt text). Defaults to `false`. |
| `lang` | string | HTML `lang` attribute for web/PDF output. Defaults to `en`. |
| `shiftHeadingLevelBy` | number | Shift Markdown heading levels by an integer (Pandoc-style; negative values can promote a leading level-N heading to the document title). Defaults to `0`. |
| `sectionOrder` | string[] | Order of top-level documentation folders in the sidebar and heading numbering (e.g. `["guide", "markdown", "mermaid", "agents"]`). Unlisted sections follow alphabetically. |

`docs.config.json` is not copied to the output directory.

## CLI options

```text
flowdoc build <input> [options]

  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: all)
  --title <title>        Site/document title
  --name <name>          Base name for PDF/DOCX files (default: docs)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --heading-numbers      Number headings automatically
  --playground           Generate a static Mermaid playground page
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --plugin <file>        Load a custom block plugin module (repeatable)
  --manifest             Write manifest.json in the output with hashes and options
  --offline              Block remote images (replace with alt text)
  --lang <code>          HTML language tag (default: docs.config.json "lang" or en)
  --shift-heading-level-by <n>  Shift Markdown heading levels by an integer
  -h, --help             Show help
```

Examples:

```shell
flowdoc build ./content --out ./dist
flowdoc build ./content --out ./dist --format web --theme classic-serif
flowdoc build ./content --out ./dist --format pdf,docx --name handbook --heading-numbers --playground
```

- `--format` accepts any combination of `web`, `pdf`, and `docx`.
- `--name` changes the output file names from `docs.pdf` / `docs.docx` to `<name>.pdf` / `<name>.docx`.
- Command-line values override `docs.config.json`.
- `lang` (or `--lang`) sets the HTML `lang` attribute for web/PDF output.
- Local images and data sources must stay inside the content root; for single-file reports/slides the default asset root is the Markdown file's directory. Use `--asset-root <dir>` on `report`/`slides`/`check` to widen it.

## Front matter

Every Markdown document can override its title, description, and order:

```yaml
---
title: Configuration
description: Configure flowdoc with docs.config.json, CLI options, and front matter.
order: 2
---
```

| Field | Description |
| --- | --- |
| `title` | Page title and navigation label. Defaults to the first `#` heading, then the filename. |
| `description` | Shown below the page title and used on the PDF/DOCX cover. |
| `order` | Sort order within the same directory (lower first; default `1000`). |
| `unnumbered` | Exclude this page and its headings from heading numbering without consuming a number. |

## Ordering and sections

- Documents are sorted by directory, then by `order`, then by file slug.
- Top-level folders under `docs/` become sidebar sections. For example, `docs/guide/` appears under **Guide**.
- The home page is rendered separately and shown as the first navigation link.
- Heading anchors are generated automatically; use a custom ID with `{#custom-id}` when needed.

## Links and local assets

- Links between Markdown files are rewritten to the generated HTML page paths.
- Relative image paths are kept in the web output and resolved from the Markdown file for PDF and DOCX.
- Non-Markdown files in the content directory (images, downloads, and other assets) are copied into the web output with their relative paths preserved.
- External links open in a new tab in the website output and keep their URLs in PDF/DOCX. Links and image URLs are sanitized using allowed URL schemes.

## Related pages

- [Themes](./themes.md) — presets, custom theme JSON, and palette tokens.
- [Outputs](./outputs.md) — format-specific behavior, heading numbering, and limitations.
