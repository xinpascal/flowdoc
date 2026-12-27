# flowdoc report blocks reference

Syntax: wrap block body with `:::kind ...` on the opening line and `:::` alone on the closing line. Bodies parse as normal Markdown.

## Blocks

| Block | Purpose | Notes |
| --- | --- | --- |
| `:::status state="needs-review"` | Current status / review gate | States: `draft`, `needs-review`, `needs-decision`, `approved`, `blocked`; optional `label` |
| `:::summary` | Executive conclusion first | Bullets or short paragraphs |
| `:::metrics` | KPI table | Markdown table becomes metric cards in HTML, table in PDF/DOCX |
| `:::actions` | Task list with `- [ ]` / `- [x]` | Checkbox card in HTML |
| `:::decision owner="Architecture review"` | Explicit decision requested | `owner` shown in label; body asks the question |
| `:::details title="Raw logs"` | Supporting detail | Collapsed in HTML; expanded in PDF/DOCX |
| `:::evidence` | Evidence links/list | Optional `title` |
| `:::datatable src="./data.csv" title="Data"` | Sortable data table | CSV/TSV/JSON `src` or inline Markdown table |
| `:::chart type="bar" src="./data.csv" x="label" y="value" title="Chart"` | Inline SVG chart | `bar`, `line`, `pie`, `progress`, `heatmap`; `width`/`height` optional; inline table supported |
| `:::risk` / `:::assumption` / `:::limitation` | Semantic callouts | Optional `title`; flag uncertainty/scope explicitly |
| `:::figure id="arch" caption="Architecture"` | Numbered figure | Nested image or `src="..."` + optional `alt="..."` |
| `:::table id="costs" caption="Cost comparison"` | Numbered table | Wraps a Markdown table |
| `:::timeline title="Incident timeline"` | Timeline (official registry pilot block) | Load plugin via `--plugin` or `flowdoc block add`; list items `09:00 — event` |
| `:::gallery` | Image-entry cards | List items `- [![Title](image)](href) Description` |

## Charts and data tables

| Chart type | Use for |
| --- | --- |
| `bar` | Compare values across categories |
| `line` | Trends across ordered categories/time |
| `pie` | Part-to-whole with positive values |
| `progress` | Completion/percentage bars per row |
| `heatmap` | Matrix; first column = rows, remaining numeric columns = cells |

Data sources:

- External file: `src="./data.csv"` (CSV, TSV, JSON; relative to Markdown, inside asset root).
- Inline chart table: Markdown table inside `:::chart`.
- Sortable table: Markdown table inside `:::datatable`.

## Figures, tables, citations

| Syntax | Behavior |
| --- | --- |
| `[@fig:id]` / `[@tab:id]` | Link to numbered figure/table; without explicit `id`, use the number such as `[@fig:2]` |
| `[@source:id]` / `[@src:id]` | Link to numbered Sources entry (and Sources slide in decks) |
| `sources[].id` in front matter | Required target for source citations |
| `flowdoc check` codes | `BROKEN_XREF`, `DUPLICATE_XREF`, `MISSING_IMAGE`, `MISSING_DATA`, `INVALID_CHART`, `REMOTE_IMAGE`, `UNSAFE_URL`, `MISSING_FOOTNOTE`, `UNCLOSED_CONTAINER` |

## Front matter metadata

| Field | Notes |
| --- | --- |
| `title`, `description` | Cover and HTML title |
| `status` | One of `draft`, `needs-review`, `needs-decision`, `approved`, `blocked` |
| `agent` | `{ name, model, runId }` or string; provenance/footer |
| `audience`, `version`, `confidence`, `generatedAt` | Cover metadata and manifest |
| `lang` | HTML `lang` attribute; CLI `--lang` overrides |
| `organization`, `logo`, `footer` | Branding; local logo inlined |
| `review` | `true` adds review form and section-comment UI |
| `sources` | List of `{ id, title, href }`; sources with `id` become numbered and citable |

## Slides

- `---` separates slides; front matter `title` adds a cover slide.
- Active front matter `sources` add an automatic Sources slide.
- HTML deck: keyboard navigation, progress bar, theme dots/toggle, fullscreen `F`.
- PDF: one 16:9 landscape page per slide.
