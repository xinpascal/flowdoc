# flowdoc

**flowdoc** turns a directory of Markdown files into three publishing outputs from one source:

- a static documentation website with sidebar navigation, page TOC, code highlighting, themes, and optional Playground
- a PDF with a cover, interactive table of contents, bookmarks, page numbers, vector Mermaid diagrams, and LaTeX math
- a DOCX with a Word table of contents, themed headings and tables, embedded Mermaid diagrams, math equations, and footer page numbers

flowdoc is a standalone Node.js CLI project. Mermaid diagrams are rendered with [`@flowdoc/pele`](https://www.npmjs.com/package/@flowdoc/pele), a published fork of [Pele](https://github.com/obsidianmd/pele) maintained at [xinpascal/pele](https://github.com/xinpascal/pele). The npm dependency is installed with `npm install`; a local Pele checkout is not required for normal use.

## Vision

flowdoc is built to become the presentation layer for AI-native agents: an agent finishes a research step, analysis, experiment, or implementation task, writes structured Markdown, and flowdoc turns it into a report an expert can directly read, review, and act on.

Capabilities around that vision include:

- **Single-file HTML reports** that can be shared offline, plus matching PDF and DOCX output
- **Report metadata** (agent, run ID, status, audience, version, sources) and a report cover
- **Report building blocks** such as status, summary, metrics, decisions, evidence, risks, action items, numbered figures/tables, and cross-references
- **Machine-readable checks, diffs, and manifests** (`flowdoc check --json`, `flowdoc diff --json`) so agents can validate, compare, and fix their own output
- **Self-contained slide decks** (`flowdoc slides`) for presenting results to a live audience, with optional landscape PDF
- **Live preview and agent integration** (`flowdoc serve --watch`, MCP tools, structured render APIs)
- **Security and trust defaults** for agent-generated HTML, links, and assets

See the [Agent Report design draft](docs/design/agent-report.md) for the product, architecture, and phased implementation plan, and [docs/agent-instructions.md](docs/agent-instructions.md) for a copyable `AGENTS.md` / agent skill snippet. The Agents section also includes **Examples and workflows** pages with runnable pilot loops and domain patterns.

## Requirements

- Node.js 22 or newer.
- Google Chrome or Chromium for PDF and DOCX generation. flowdoc checks common Chrome locations, or set `CHROME` to the browser executable. You can also run `npx playwright install chromium`.

## Install and use

The published package is `@flowdoc/flowdoc`; the executable it installs is named `flowdoc`.

Use it directly with npx:

```sh
npx @flowdoc/flowdoc build ./content --out ./dist
```

Or install it globally and call `flowdoc` directly:

```sh
npm install -g @flowdoc/flowdoc
flowdoc build ./content --out ./dist
```

### Library API

The package also exposes a programmatic ESM API with TypeScript declarations:

```js
import { checkReport, renderReport, renderSlides, buildProject, diffReports } from '@flowdoc/flowdoc';

const result = await renderReport('./report.md', {
  out: './report-out',
  formats: ['html', 'pdf', 'docx'],
  manifest: true,
});

const diagnostics = checkReport('./report.md');
const diff = diffReports('./report.v1.md', './report.md');

// Or pass Markdown content directly (no temporary file needed by the caller):
const inline = await renderReport({ markdown: '---\ntitle: Draft\n---\n\nHello.' }, { out: './draft.html' });
```

Exported helpers include the high-level aliases `renderReport`, `checkReport`, and `renderSlides` (accepting a file/directory path or `{ markdown }`), the lower-level `buildReport`, `buildProject`, `buildSlides`, `diffReports`, `renderMarkdownHtml`, `parseDocFile`, `parseReportMetadata`, `sanitizeRawHtml`, `registerBlockPlugin` / `loadBlockPlugins`, `listTemplates` / `getTemplate` / `initProject`, along with their TypeScript option/result types.

### From source

Run from the flowdoc repository:

```sh
npm install
npm run build
node dist/cli.js build ./content --out ./dist
```

For continuous local use, link the binary and call `flowdoc` directly:

```sh
npm link
flowdoc build ./content --out ./dist
```

During development you can skip the build step:

```sh
npm run dev -- build fixtures/content --out fixtures/out
```

## Quick start

```sh
# Build all formats
npx @flowdoc/flowdoc build ./content --out ./dist

# Website only, with a specific theme
npx @flowdoc/flowdoc build ./content --out ./dist --format web --theme classic-serif

# PDF and DOCX with heading numbering and the Mermaid Playground
npx @flowdoc/flowdoc build ./content --out ./dist --format pdf,docx --heading-numbers --playground
```

The CLI writes a summary of generated outputs and exits non-zero on invalid options or generation errors.

## Input layout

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
- `pages/index.md` is the optional home page. Without it, `docs/index.md` is used as the home page.
- Other Markdown files under `docs/` become documentation pages, grouped into sidebar sections by their first directory (for example `docs/guide/` becomes **Guide**).
- If there is no `docs/` folder, Markdown files directly under the input directory are used.
- Non-Markdown files such as images are copied to the web output with relative paths preserved.
- Files and folders starting with `.` or `_` are ignored.

### Front matter

Each Markdown document can start with YAML front matter:

```yaml
---
title: Configuration
description: Configure flowdoc with docs.config.json, CLI options, and front matter.
order: 2
---
```

- `title` sets the page title and navigation label. It defaults to the first `#` heading, then the filename.
- `description` is shown below the page title and used on the PDF/DOCX cover.
- `order` controls ordering within the same directory (lower first; default `1000`).
- Links to other `.md` files are rewritten to the generated `.html` paths.
- Headings are grouped into the active page's sidebar TOC and the PDF/DOCX table of contents.

## Configuration

Create `docs.config.json` at the root of the content directory:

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
| `theme` | string or object | Preset name, path to a JSON theme file, or inline custom theme object. Defaults to `flexoki`. |
| `headingNumbers` | boolean | Number document titles and headings automatically. Defaults to `false`. |
| `playground` | boolean | Generate the static Mermaid Playground page in web output. Defaults to `false`. |
| `allowRawHtml` | boolean | Trust raw HTML in Markdown and skip sanitization/warnings. Defaults to `false` (unsafe markup is sanitized). |
| `offline` | boolean | Block remote images in web/PDF output (replace with alt text). Defaults to `false`. |
| `lang` | string | HTML `lang` attribute for web/PDF output. Defaults to `en`. |
| `sectionOrder` | string[] | Order of top-level documentation folders in the sidebar and heading numbering. Unlisted sections follow alphabetically. |

Command-line options override `docs.config.json`. `docs.config.json` is not copied to the output directory.

### CLI options

```text
flowdoc --version

flowdoc build <input> [options]

  -o, --out <dir>        Output directory (default: ./dist)
  -f, --format <list>    Comma-separated formats: web,pdf,docx (default: all)
  --title <title>        Site/document title
  --name <name>          Base name for PDF/DOCX files (default: docs)
  --theme <name|file>    Theme preset name or JSON theme file (default: flexoki)
  --heading-numbers      Number headings automatically
  --playground           Generate a static Mermaid playground page (web output)
  --allow-raw-html       Trust raw HTML in Markdown (default: sanitize unsafe markup)
  --plugin <file>        Load a custom block plugin module (repeatable)
  --manifest             Write manifest.json in the output with input/output hashes and options
  --offline              Block remote images (replace with alt text)
  --lang <code>          HTML language tag (default: docs.config.json "lang" or en)
  -h, --help             Show help

flowdoc check <input> [--json]

flowdoc diff <old.md> <new.md> [--out <file>] [--json]
```

### Checking documents

`flowdoc check` validates front matter, local links and anchors, cross-references, images, footnotes, Mermaid diagrams, LaTeX math, tables, container blocks, and URL schemes without writing output:

```sh
flowdoc check ./content
flowdoc check ./content --json
flowdoc check ./report.md --json
flowdoc check ./report.md --strict
```

Diagnostics include file, line/column, severity, stable code, message, and fix hint. The command exits with status `1` when errors are found, making it suitable for agent loops and CI. Add `--strict` to treat warnings (remote images, missing alt text, unsafe raw HTML, etc.) as failures. Report front matter `logo` paths, `organization`/`footer` types, and remote figure images are validated as well.

### Local asset root

Local images, logos, and data sources (`:::chart` / `:::datatable` `src`) are restricted to an asset root:

- `flowdoc build`: the content input directory
- `flowdoc report` / `flowdoc slides`: the directory containing the Markdown file
- `flowdoc check`: the content directory, or the report directory for a single file

Paths resolving outside that root (including symlinks) are treated as missing (`MISSING_IMAGE` / `MISSING_DATA`), and unresolved local images are not inlined (their alt text is shown instead). Local `<img>` tags inside raw HTML follow the same rules and are inlined in single-file reports/slides. Use `--asset-root <dir>` on `report`, `slides`, `check`, or the corresponding `assetRoot` JS/MCP option to allow a wider trusted directory such as a monorepo root.

### Build manifest

`flowdoc build --manifest` writes `<out>/manifest.json` with:

- every input file under the content directory (`path`, `bytes`, `sha256`)
- resolved options (`title`, `theme`, `formats`, `fileName`, `headingNumbers`, `playground`, `allowRawHtml`)
- every generated output file (`path`, `bytes`, `sha256`), excluding the manifest itself

The manifest is deterministic (no timestamps) and can be used to verify a static deployment or fingerprint build outputs.

### Raw HTML

Markdown can contain inline and block HTML such as `<kbd>Ctrl</kbd>`, `<br>`, `<details>`, or `<div align="center">`. For a manual conversion, these normal formatting tags keep working. By default flowdoc sanitizes raw HTML before writing HTML/PDF output:

- keeps common formatting/layout tags (`kbd`, `br`, `details`/`summary`, `div`, `span`, `a`, `img`, `table`, headings, lists, etc.) and safe attributes
- removes active content such as `<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, event handler attributes (`onerror`, `onclick`, ...), unsafe URLs (`javascript:`, `vbscript:`, `data:text/html`), and dangerous CSS (`expression()`, `url()`, `@import`)
- adds `rel="noopener noreferrer"` to links with `target="_blank"`

Markdown links, images, and file cards are also checked at render time: unsafe schemes such as `javascript:`, `vbscript:`, or `data:text/html` are rendered as plain label text instead of active links/embeds, and `flowdoc check` reports them as `UNSAFE_URL` errors.

`flowdoc check` reports suspicious raw HTML as warnings (`UNSAFE_RAW_HTML`). If you fully trust the Markdown source and want raw HTML preserved verbatim, pass `--allow-raw-html` to `build`, `report`, `serve`, and `check`, set `"allowRawHtml": true` in `docs.config.json`, or pass `allowRawHtml: true` to the JS API/MCP tools.

### Agent reports

`flowdoc report` renders a single Markdown file into one self-contained HTML report with inlined CSS, scripts, local images, Mermaid SVG, and math:

```sh
flowdoc report ./report.md --out ./report.html
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --theme classic-serif --json
flowdoc report ./report.md --out ./report.html --allow-raw-html
flowdoc report ./report.md --out ./report.html --no-script
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json
flowdoc report ./report.md --out ./report.html --redact 'sk-[A-Za-z0-9]+' --redact-placeholder '[MASKED]'
flowdoc report ./report.md --out ./report.html --offline
```

Report HTML inlines CSS/JS/local images and includes a Content Security Policy meta tag plus a light/dark/system theme toggle in the top-right corner; `--offline` replaces remote images with their alt text and removes HTTP(S) sources from CSP for a fully offline deliverable; reports with at least two H2/H3 headings get automatic Contents navigation in HTML, a Word TOC field in DOCX, and PDF bookmarks from headings.

Report front matter supports:

```yaml
title: Migration assessment
description: Risk and cost comparison for three migration paths
agent:
  name: coding-agent
  model: sonnet-5
  runId: run-001
status: needs-review # draft | needs-review | needs-decision | approved | blocked
audience: Architecture review
version: v3
confidence: medium
generatedAt: 2026-12-27T10:00:00+08:00
lang: en # HTML lang attribute (optional, default: en)
organization: Acme Research # shown on the cover (optional)
logo: ./logo.svg # inlined on the cover and DOCX cover (optional)
footer: Confidential · Acme Research # replaces the default provenance footer (optional)
review: true # include the Approve / Request changes form
sources:
  - title: Benchmark results
    href: ./benchmark.csv
```

Report blocks render semantically in HTML/PDF/DOCX:

```markdown
:::status state="needs-decision"
Waiting for the migration window to be approved.
:::

:::summary
- Recommended option B
- Main risk is legacy data validation
:::

:::metrics
| Metric | Value | Change |
| --- | ---: | ---: |
| Coverage | 87% | +4.2% |
:::

:::actions
- [ ] @alice confirm the migration window
- [x] @bob rerun the backup drill
:::

:::decision owner="Architecture review"
Approve migration on Saturday?
:::

:::risk
Legacy validation is the main risk.
:::

:::assumption
All sample rows are representative.
:::

:::limitation
The dataset covers only one quarter.
:::

:::details title="Raw logs"
Collapsible on the web; expanded in PDF and DOCX.
:::

:::evidence
- Benchmark run 001
- Review checklist
:::

:::datatable src="./benchmark.csv" title="Benchmark data"
:::

:::chart type="bar" src="./benchmark.csv" x="metric" y="current" title="Current metrics"
:::

:::figure id="architecture" caption="Migration architecture"
![Migration architecture](./architecture.svg)
:::

:::table id="options" caption="Option comparison"
| Option | Cost | Risk |
| --- | ---: | --- |
| A | Low | High |
| B | Medium | Low |
:::

See [@fig:architecture] and [@tab:options].
```

`datatable` loads CSV, TSV, or JSON data relative to the Markdown file and renders a sortable table in HTML. JSON supports an array of objects, an array of arrays, or `{ "columns": [...], "rows": [...] }`.

`chart` renders lightweight inline SVG charts with `type="bar"`, `type="line"`, `type="pie"`, `type="progress"`, or `type="heatmap"`; `x` and `y` select columns and default to the first label column and first numeric column. Data can come from `src="./data.csv"` (CSV/TSV/JSON) or from a Markdown table placed inside the `:::chart` block; `width` and `height` attributes control the SVG size, and inline Markdown tables inside `:::datatable` also become sortable tables. `progress` draws horizontal percentage/current-value bars per row; `heatmap` uses the first column as row labels and every remaining numeric column as a colored cell. DOCX embeds a rasterized version of the chart.

`figure` and `table` number captioned figures and tables automatically (`Figure 1`, `Table 1`, ...). Give them an `id` to reference them from anywhere in the report with `[@fig:id]` or `[@tab:id]`; without an `id`, the reference uses the number (`[@fig:2]`). `figure` accepts either a nested Markdown image or `src="..."` plus optional `alt="..."`. Tables can also use `caption="..."` directly; cross-references become clickable links in HTML and plain `Figure N` / `Table N` text in PDF/DOCX. `flowdoc check` reports `BROKEN_XREF` for unresolved references and `DUPLICATE_XREF` for repeated explicit ids. Front matter `sources` entries can carry an `id` and be cited in the body with `[@source:id]` (or `[@src:id]`), rendering numbered links to the numbered Sources list in reports and slides. Unsafe source URLs are rejected by `check` (`UNSAFE_URL`) and rendered as plain text; duplicate source ids are flagged.

Organizations can brand a report with `organization`, `logo` (local path or HTTP(S) URL), and `footer`. The logo is inlined into the single-file HTML/PDF and embedded in DOCX; the footer appears at the end of HTML, in the PDF page footer, and in the DOCX page footer. Without a custom `footer`, reports show `Generated by flowdoc · Agent (run) · Version` as provenance.

### Offline mode

`flowdoc build --offline` (or `"offline": true` in `docs.config.json`), `flowdoc report --offline`, and `flowdoc slides --offline` produce deliverables that make no remote image requests:

- remote Markdown/raw-HTML images are replaced by their alt text (local images are still inlined)
- the CSP `img-src` is restricted to `data: blob: 'self' file:`
- the manifest records `offline: true` for reports

`flowdoc check` warns (`REMOTE_IMAGE`) when Markdown references a remote image that will not be embedded offline.

### Redacting sensitive content

When sharing a report or deck, `--redact <regex>` (repeatable) replaces matching text in the Markdown body and front matter metadata before parsing/rendering. `--redact-placeholder <text>` sets the replacement (default `[REDACTED]`). Redaction is applied before HTML/PDF/DOCX rendering and before local images/links are resolved, and the manifest records the patterns used.

```sh
flowdoc report ./report.md --out ./report.html --redact 'sk-[A-Za-z0-9]+' --redact 'token=\S+'
flowdoc slides ./deck.md --out ./deck.html --redact 'api_key=\S+'
```

Invalid regex patterns fail loudly; redaction is a best-effort safeguard, not a guarantee — review output before sharing.

### Review and approval loop

Add `review: true` to report front matter to include a review form at the end of the HTML report. Each H2/H3 heading gets a **Comment** button for attaching section-specific annotations. A reviewer can enter their name, overall comment, and section comments, then choose **Approve** or **Request changes**:

- under `flowdoc serve ./report.md`, submitting posts to `/__flowdoc/review` and saves `report.review.json` next to the Markdown source (with `reportHash`, `decision`, `reviewer`, `comment`, `sectionComments: [{ section, headingId, comment }]`, `reviewedAt`, and `savedAt`); `GET /__flowdoc/review` returns the latest saved review plus `currentHash` and `stale` (true when the Markdown changed since it was reviewed, shown as a warning in the preview and returned by MCP `read_review`)
- for a standalone HTML file, submitting downloads the same JSON payload so it can be sent back to the agent
- agents can read the saved decision through the MCP `read_review` tool or by reading the JSON file directly

### Comparing report versions

Agents iterate, and reviewers need to see what changed. `flowdoc diff` compares two Markdown report versions and highlights metadata changes, added or removed report blocks, and line-level content changes:

```sh
flowdoc diff report.v1.md report.v2.md
flowdoc diff report.v1.md report.v2.md --out changes.html --theme classic-serif
flowdoc diff report.v1.md report.v2.md --json
```

- the default output is a readable patch with metadata/block summaries and unified hunks
- `--out changes.html` writes a self-contained, theme-aware HTML diff page
- `--out changes.json` (or `--json`) returns structured metadata changes, stats, report-block changes, and numbered hunks
- unchanged reports report `No changes.` and `"identical": true`

### Block registry and copy-in blocks

The official block registry is a static JSON index (`registry/index.json`) with preview-first metadata and copy-in source files:

```sh
flowdoc block list
flowdoc block show timeline
flowdoc block add timeline --out ./blocks/timeline
flowdoc report ./blocks/timeline/example.md --out ./timeline.html --plugin ./blocks/timeline/block.mjs
```

`flowdoc block add` copies the plugin source, README, and example into your project so the block can be customized and versioned locally. For docs builds, list copied plugins in `docs.config.json`:

```json
{ "plugins": ["./blocks/timeline/block.mjs"] }
```

The registry currently starts with one pilot block, `timeline`; more high-value blocks will be added incrementally after validation.

### Block SDK and custom block plugins

A **block** is a semantic content unit in Markdown; a **plugin** is the JavaScript package that registers custom blocks. Pass `--plugin <file.mjs>` (repeatable) to `build`, `report`, `slides`, `serve`, `check`, or `mcp` to extend flowdoc with custom `:::kind` containers:

```js
// plugins/callout.mjs
export default [
  {
    name: 'callout',
    label: 'Callout', // optional label used by DOCX fallback
    renderHtml({ attrs, childrenHtml, escapeHtml }) {
      return `<aside class="callout callout-${escapeHtml(attrs.tone ?? 'info')}">` +
        `<strong>${escapeHtml(attrs.title ?? 'Callout')}</strong>${childrenHtml}</aside>`;
    },
  },
];
```

```markdown
:::callout tone="warn" title="Heads up"
Markdown **inside** the block is rendered normally.
:::
```

```sh
flowdoc report ./report.md --out ./report.html --plugin ./plugins/callout.mjs
flowdoc build ./content --out ./dist --plugin ./plugins/callout.mjs
flowdoc check ./report.md --plugin ./plugins/callout.mjs --json
```

- plugin container bodies support normal Markdown, nested blocks, links (validated by `check`), images, Mermaid, and math
- attributes are parsed from the opening line (`key="value"`), and a plain opening title becomes `attrs.title`
- plugin HTML is rendered in HTML/PDF/slides; DOCX renders the optional `label`/`attrs.title` followed by the block body
- if a plugin was registered during parsing but is unavailable at render time, flowdoc falls back to rendering the block children inside a plain `plugin-block` wrapper
- plugin modules are trusted local JavaScript; only load plugins you reviewed, and use `escapeHtml` when interpolating attributes/content

### Slides

`flowdoc slides` turns a Markdown file into a self-contained presentation deck. Separate slides with `---` horizontal rules and set `title` (and optional `description`, `organization`, `agent`) in front matter to get a cover slide:

```markdown
---
title: Migration Plan Review
description: Moving the billing service to Region B
organization: Acme Research
---

## Recommendation

- Lower latency
- No downtime

---

## Metrics

| Metric | Before | After |
| --- | ---: | ---: |
| p95 | 420ms | 180ms |
```

```sh
flowdoc slides ./deck.md --out ./deck.html
flowdoc slides ./deck.md --out ./deck-out --format html,pdf --theme classic-serif
flowdoc slides ./deck.md --out ./deck-out --format html,pdf --manifest
```

- HTML: arrow keys / Space / PageUp / PageDown / Home / End navigate, `F` toggles fullscreen, swipe-free nav buttons and a progress bar are included, the current slide is kept in the URL hash, and a light/dark/system theme toggle sits in the top-right corner
- PDF: one 16:9 landscape page per slide, ready to present or print
- Inline CSS/JS, theme variables, local images, Mermaid SVGs, math, and report blocks are supported; raw HTML is sanitized by default and `--allow-raw-html` / `--no-script` / `--offline` behave like `flowdoc report`
- front matter `sources` add an automatic final Sources slide; `[@source:id]` citations link to it
- `--manifest` writes `<output-base>.manifest.json` next to the deck with input/output SHA-256 hashes, deck metadata, resolved options, and slide count
- `render_slides` is available as an MCP tool

### Report templates

`flowdoc init` scaffolds a report with front matter and report blocks:

```sh
flowdoc init --list
flowdoc init ./my-report --template status-report
flowdoc report ./my-report/report.md --out ./my-report/report.html
```

Available templates: `status-report`, `decision-memo`, `research-report`, `experiment-report`, `code-review-report`, `incident-postmortem`. Each template includes a `README.md` with its intended use; `experiment-report` also ships sample `results.csv` chart data. Existing `report.md` is preserved unless `--force` is passed.

### Live preview

`flowdoc serve` builds the documentation site locally and reloads connected browsers when source files change:

```sh
flowdoc serve ./content --port 3000 --watch
flowdoc serve ./content --port 3000 --playground --theme material-blue
flowdoc serve ./report.md --port 3000 --watch
flowdoc serve ./report.md --port 3000 --open
```

- previews a content directory, or a single Markdown report file
- `--open` opens the preview URL in the default browser
- `--offline`, `--lang`, `--redact` / `--redact-placeholder`, and `--asset-root` mirror the `report` and `build` options so previews match what will be delivered
- for reports with `review: true`, the preview shows the latest saved review decision, comment, and section comments on reload
- binds to `127.0.0.1` by default
- serves `index.html`, pretty extensionless routes such as `/guide/getting-started`, and assets
- injects a live-reload client through `/__flowdoc/events`
- provides `/__flowdoc/health` for readiness checks
- use `--no-watch` to disable rebuilding

### Agent skill

flowdoc ships an Agent Skill (`skills/flowdoc/SKILL.md`) that teaches report-writing, validation, rendering, review, and safety workflows. Install it into a project's agent skills directory:

```sh
flowdoc skill show                 # print SKILL.md
flowdoc skill path                 # print packaged skill directory
flowdoc skill install              # copy to .claude/skills/flowdoc
flowdoc skill install --dir ./skills/flowdoc --force
```

The skill uses progressive disclosure: the main `SKILL.md` routes common tasks, while `references/report-blocks.md` and `references/tools-and-review.md` hold block syntax and CLI/MCP/review details. Use the skill for **procedural guidance**, MCP for **runtime tool calls**, and `docs/agent-instructions.md` when a short copyable `AGENTS.md` snippet is enough.

### MCP server

`flowdoc mcp` runs a stdio MCP server so agents can validate and render reports through tool calls:

```json
{
  "mcpServers": {
    "flowdoc": {
      "command": "flowdoc",
      "args": ["mcp"]
    }
  }
}
```

Available tools:

- `check_report` — run `flowdoc check` diagnostics on a Markdown file, content directory, or inline `markdown` string
- `render_report` — render a Markdown report to `html`, `pdf`, and/or `docx` (from `path` or inline `markdown`)
- `render_slides` — render a Markdown deck to self-contained HTML and/or landscape PDF (from `path` or inline `markdown`)
- `preview_report` — start a local live-reload preview server for a report, content directory, or inline `markdown` and return its URL
- `stop_preview` — stop one preview server by URL, or all previews when `url` is omitted
- `list_templates` — list available report templates
- `get_template` — read a template by name, including `report.md`, `README.md`, and sample data files
- `diff_reports` — compare two Markdown report versions and return structured changes
- `read_review` — read the saved human review decision JSON for a Markdown report

## Themes

Every theme defines a light and a dark palette. The website switch follows the system preference by default and supports light, dark, and system modes. The static website bundles **all preset themes plus any custom theme** and shows a row of theme dots in the sidebar and mobile header:

- each dot is a solid circle filled with that theme's primary foreground color
- readers can switch themes without rebuilding the site
- single-file reports, diff pages, and slide decks bundle all presets too and show the same theme dots (plus a light/dark/system toggle) in the top-right corner; `--theme` sets their initial preset
- the theme selected in `docs.config.json` or with `--theme` is the default for new visitors
- a reader's theme choices are remembered in `localStorage`
- PDF and DOCX output use the selected theme's light palette

Each Material theme gives headings a distinct decoration (filled blocks, full-width underlines, centered titles with lines behind a title mask, offset shadows, outlined badges, or gradient lines). Flexoki and Classic Serif keep plain headings. The DOCX output mirrors these heading styles.

### Presets

- `flexoki` (default) — warm neutral paper palette with a black primary foreground
- `classic-serif` — Flexoki-style warm paper palette with Times New Roman / Courier New fonts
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
flowdoc build ./content --out ./dist --theme classic-serif
```

### Custom themes

Create a JSON theme file (or pass the object directly as `theme` in `docs.config.json`). Start from a preset with `extends`, then override site colors, syntax colors, diagram colors, or fonts for `light` and/or `dark`:

```json
{
  "extends": "material-blue",
  "name": "my-brand",
  "fontSans": "Georgia, serif",
  "fontMono": "Courier New, monospace",
  "fontFiles": [
    { "family": "Inter", "src": "./fonts/Inter-Regular.woff2", "weight": 400, "style": "normal" }
  ],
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

Reference the file from `docs.config.json`:

```json
{ "theme": "./my-theme.json" }
```

or with `flowdoc build ... --theme ./my-theme.json`. `fontFiles` embeds local `.woff2`/`.woff`/`.ttf`/`.otf` files (resolved relative to the theme file) directly into the generated CSS as `@font-face` data URLs, so single-file reports, slides, and offline sites carry their custom fonts without extra requests. Invalid theme names, unknown tokens, malformed diagram series, and missing/unsupported font files report errors.

Supported palette keys:

- **Site**: `ink`, `panel`, `line`, `lineHover`, `lineActive`, `faint`, `muted`, `foreground` (primary foreground for titles and headings), `foregroundSecondary` (secondary foreground for body content), `accent`, `selection`
- **Legacy aliases**: `paper` maps to `foreground`, `body` maps to `foregroundSecondary`
- **Syntax**: `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `magenta`, `muted`, `comment`
- **Diagram**: `bg`, `fg`, `fgOnLight`, `fgOnDark`, `muted`, `line`, `surface`, `surfaceAlt`, `border`, `accent`, `critical`, `series` (array of 8 colors), `divider`, `cardBorder`
- **Typography**: `fontSans`, `fontMono`

## Markdown support

Standard Markdown support includes headings, emphasis, strikethrough, inline code, links, images, lists, task lists, block quotes, tables, fenced code blocks, raw HTML, footnotes, and horizontal rules. LaTeX math uses `$...$` for inline math and `$$...$$` for display math. Mermaid fenced blocks are rendered with `@flowdoc/pele`.

### Markdown extensions

Non-standard extensions are supported across HTML, PDF, and DOCX. Sections marked with the `ext` badge in the example docs use these extensions:

- **Admonitions** (`:::note`, `:::tip`, `:::important`, `:::warning`, `:::caution`), with optional custom titles. GitHub Alerts (`> [!NOTE]`) are also parsed for compatibility.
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
  The website switches tabs interactively; PDF and DOCX show every tab's content.
- **Gallery**: `:::gallery` container whose list items with linked images render as responsive image-entry cards (image alt text = title, remaining item text = description).
- **Code block titles and line highlighting**: ```` ```ts title="example.ts" {2,4-6} ````
- **Table of contents directive**: put `[TOC]` or `[[toc]]` on its own line.
- **Custom heading IDs**: append `{#custom-id}` to a heading; it becomes the anchor ID used by links, sidebars, and PDF/DOCX TOCs.
- **Badges**: inline `:badge[ext]` badges; badges in headings also appear in sidebars, `[TOC]`, and PDF/DOCX tables of contents.
- **Highlighting changes**: `{--deleted--}` (red, strikethrough), `{++added++}` (green, underline), `{~~old~>new~~}` (red strikethrough to green underline), `{==highlighted==}` (yellow background).
- **Subscript & superscript**: `H~2~O` for subscript and `A^T^A` for superscript.
- **File cards**: `:file[docs.pdf](../docs.pdf)` renders a download card with a file-type logo, filename, and resolved file size; pass `{size="1.9 MB"}` to set a size manually.
- **Heading numbering**: enable with `"headingNumbers": true` or `--heading-numbers`. Documents grouped in top-level sections are numbered hierarchically (`1 Guide`, `1.1 Getting started`, `1.1.1 Requirements`, ...); flat document sets keep `1`, `1.1`, ... numbering in PDF and DOCX output. Website HTML headings remain unnumbered. Use `unnumbered: true` to exclude a document, or append `<!-- no-number -->` / `{#no-number}` to exclude a heading and its subheadings.

## Playground

Enable the static Mermaid Playground with `--playground` or `"playground": true` in `docs.config.json`. Web builds write `playground.html` and copy `assets/playground.js`, `assets/playground.css`, and Pele's browser bundle `assets/pele.global.js`.

- Edit Mermaid source on the left and see the live Pele SVG preview on the right.
- Samples are collected from all Mermaid blocks in the documentation.
- Every diagram in the site gets an **Open in Playground** link, and the sidebar includes a Playground child entry under Mermaid support.
- The preview follows the site's light/dark mode and theme presets; copy the source or SVG, or download a standalone SVG file.
- The Playground is completely client-side and does not affect PDF or DOCX output.

## Outputs

### Static website

`--format web` writes `<slug>.html` pages, `index.html` for the home page, and assets under `assets/`:

- responsive sidebar navigation with sections, active-page TOC, and previous/next links
- light/dark/system color modes and runtime theme-preset switching
- syntax highlighting for Mermaid, TypeScript/JavaScript, shell, CSS, and XML
- copy buttons on code blocks
- inline Pele SVG diagrams with optional Playground links
- math typeset with Temml
- local non-Markdown files copied with relative paths preserved
- `llms.txt` and `llms-full.txt` agent-readable indexes generated at the site root

### PDF

`--format pdf` renders a print HTML document through headless Chromium to `<out>/docs.pdf` (change the name with `--name`):

- cover page
- clickable table of contents page with document and `##` section links
- PDF outline/bookmarks from document headings
- footer page numbers
- A4 layout with print margins and background colors preserved
- vector Mermaid SVGs, embedded images, LaTeX math, and print-friendly tab layouts

### DOCX

`--format docx` writes `<out>/docs.docx` using the `docx` library:

- title page content and a Word table of contents field
- headings with theme fonts, colors, and Material heading decorations
- paragraphs, lists, task lists, tables with grid borders, block quotes, admonitions, tabs, code blocks, links, and images
- Mermaid diagrams rendered by `@flowdoc/pele` to SVG, rasterized to PNG in Chromium at 2x, and embedded
- LaTeX equations rasterized and embedded as images
- footer page numbers in `current / total` format

## Project structure

```text
flowdoc/
  src/            TypeScript source for parsing, rendering, and CLI
  assets/         Browser CSS/JS assets for generated sites and Playground
  fixtures/       Example documentation content used by the build and tests
  blocks/         Official pilot block sources (Block Kit / copy-in)
  registry/       Static block registry index
  skills/         Packaged agent skill instructions and references
  tests/          Vitest test suites
  package.json    Package metadata and scripts
```

`flowdoc` depends on `@flowdoc/pele` from npm; `flowdoc` releases are independent from the Pele repository.

## Example documentation project

The `fixtures/content` directory is a complete example documentation site:

- `pages/index.md` — home page and overview
- `docs/guide/` — getting started, configuration, outputs (including heading numbering), and themes
- `docs/markdown/syntax.md` — standard Markdown syntax with rendered examples and source
- `docs/markdown/extensions.md` — flowdoc extensions with rendered examples and source
- `docs/mermaid/support.md` — examples for every Mermaid diagram type supported by Pele

Build it with:

```sh
flowdoc build fixtures/content --out fixtures/out --theme material-blue --playground
```

## Development

```sh
npm run typecheck   # strict TypeScript check
npm test            # run Vitest suites
npm run build       # compile TypeScript to dist/
npm run dev -- build fixtures/content --out fixtures/out
```

## Notes and limitations

- PDF table-of-contents entries are clickable links; printed page numbers are in the footer and PDF outline. Exact printed page numbers in the TOC would require a paged-media layout pass such as Paged.js.
- Local images in web output keep their relative URLs. PDF and DOCX resolve them relative to the source Markdown file.
- DOCX internal links between pages are rendered as plain text; the DOCX table of contents field is hyperlinked.
- PDF and DOCX generation require Chrome/Chromium.
- `@flowdoc/pele` is the published fork of Pele used for deterministic diagram rendering and website theme rules.
