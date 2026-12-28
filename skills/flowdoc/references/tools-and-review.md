# flowdoc CLI, MCP, templates, and review reference

## Commands and high-value flags

| Command | Purpose | Useful flags |
| --- | --- | --- |
| `flowdoc check <input>` | Validate Markdown/content directory | `--json`, `--strict`, `--allow-raw-html`, `--asset-root <dir>`, `--shift-heading-level-by <n>`, `--plugin <file>` |
| `flowdoc report <file.md>` | Single-file HTML plus optional PDF/DOCX | `-o/--out`, `-f/--format html,pdf,docx`, `--theme`, `--title`, `--manifest`, `--json`, `--no-script`, `--offline`, `--redact <regex>`, `--redact-placeholder`, `--asset-root <dir>`, `--lang`, `--shift-heading-level-by <n>`, `--plugin` |
| `flowdoc slides <file.md>` | Self-contained deck HTML and/or 16:9 PDF | `-o/--out`, `-f/--format html,pdf`, `--theme`, `--title`, `--manifest`, `--no-script`, `--offline`, `--redact`, `--asset-root`, `--lang`, `--shift-heading-level-by <n>`, `--plugin` |
| `flowdoc diff <old.md> <new.md>` | Structural report diff | `-o/--out changes.html\|changes.json`, `--json`, `--theme`, `--title` |
| `flowdoc serve <input>` | Live preview + review workflow | `--port`, `--watch/--no-watch`, `--open`, `--offline`, `--lang`, `--redact`, `--asset-root`, `--shift-heading-level-by <n>` |
| `flowdoc init <dir> --template <name>` | Scaffold a report | `--template`, `--list`, `--force` |
| `flowdoc block list\|show\|add` | Official block registry / copy-in | `--json`, `--out <dir>`, `--force` |
| `flowdoc skill show\|path\|install` | Packaged agent skill | `--dir <dir>`, `--force` |
| `flowdoc build <dir>` | Docs site + PDF/DOCX | `-o`, `-f web,pdf,docx`, `--theme`, `--heading-numbers`, `--playground`, `--manifest`, `--offline`, `--lang`, `--shift-heading-level-by <n>`, `--plugin` |
| `flowdoc mcp` | Stdio MCP server | — |
| `flowdoc --version` | Print version | — |

Plugins can also be listed in `docs.config.json` as `"plugins": ["./blocks/timeline/block.mjs"]` for project builds/checks.

## MCP tools

All render/check/preview tools accept `path` or inline `markdown`.

| Tool | Key inputs | Output / notes |
| --- | --- | --- |
| `check_report` | `path`/`markdown`, `strict`, `allowRawHtml`, `assetRoot` | `{ ok, diagnostics }` |
| `render_report` | `path`/`markdown`, `formats`, `out`, `theme`, `title`, `manifest`, `redact`, `redactPlaceholder`, `offline`, `noScript`, `allowRawHtml`, `assetRoot`, `lang` | `{ ok, outputs, manifest? }`; outputs include `bytes`, `sha256` |
| `render_slides` | `path`/`markdown`, `formats`, `out`, `theme`, `title`, `manifest`, `redact`, `redactPlaceholder`, `offline`, `noScript`, `allowRawHtml`, `assetRoot`, `lang` | `{ ok, slides, outputs, manifest? }` |
| `preview_report` | `path`/`markdown`, `port`, `watch`, `theme`, `allowRawHtml`, `headingNumbers`, `playground` | `{ ok, url, port, input, kind }` |
| `stop_preview` | `url` (omit to stop all) | `{ ok, stopped }` |
| `list_templates` | — | `{ templates: [{ name, description }] }` |
| `get_template` | `name` | template metadata + all files with contents |
| `diff_reports` | `oldPath`, `newPath` | `{ metadata, stats, blocks, hunks, identical }` |
| `read_review` | `path` | `{ exists, review, currentHash, stale }` |

## Report JSON and manifest

- `flowdoc report --json` prints `{ ok, outputs, manifest? }`; each output has `format`, `path`, `bytes`, `sha256`.
- `--manifest` writes `<output-base>.manifest.json` with:
  - `tool`, `version`
  - `input: { path, bytes, sha256 }`
  - `metadata` (parsed report front matter)
  - `options` (`theme`, `title`, `formats`, `allowRawHtml`, `noScript`, `redact`, `offline`, `lang`)
  - `outputs: [{ format, path, bytes, sha256 }]`

## Review JSON

`<report>.review.json` (next to Markdown source when saved via `flowdoc serve`):

```json
{
  "report": "report.md",
  "reportHash": "sha256 of reviewed Markdown",
  "title": "Report title",
  "version": "v3",
  "decision": "approved | changes-requested",
  "reviewer": "Reviewer name",
  "comment": "Overall comment",
  "sectionComments": [
    { "section": "Summary", "headingId": "summary", "comment": "Clarify this section." }
  ],
  "reviewedAt": "ISO timestamp",
  "savedAt": "ISO timestamp"
}
```

- `GET /__flowdoc/review` and MCP `read_review` also return `currentHash` and `stale`.
- `stale: true` means the Markdown changed after the review; request a fresh review before relying on approval.
- A standalone HTML report downloads the same JSON payload when the review form is submitted.

## Templates

`flowdoc init <dir> --template <name>`:

| Template | Use |
| --- | --- |
| `status-report` | Progress, metrics, actions, decisions |
| `decision-memo` | Options, trade-offs, recommendation, required decision |
| `research-report` | Question, evidence, findings, next steps |
| `experiment-report` | Hypothesis, method, sample `results.csv`, chart + captioned table |
| `code-review-report` | Findings, verification, risks, required fixes |
| `incident-postmortem` | Timeline, impact, root cause, owned follow-ups |

## Templates/examples location

- Templates ship in the `templates/` directory (each with `report.md` and `README.md`).
- Block registry lives in `registry/index.json`; official pilot `timeline` source is in `blocks/timeline/`.
