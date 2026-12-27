---
title: Agent integration
description: End-to-end workflow for agents that author, validate, render, and revise flowdoc reports.
order: 3
---

This page describes the full agent loop: author Markdown, validate it, render deliverables, collect human review feedback, present results, and compare revisions. See [Examples and workflows](./overview.md) for runnable pilots and domain scenarios.

```mermaid
flowchart LR
  A["Write<br/>report.md"] --> B{"check<br/>--json"}
  B -- errors --> A
  B -- ok --> C["Render<br/>outputs"]
  C --> D["Serve &<br/>review"]
  D --> E["Read review<br/>& revise"]
  E --> A
```

## Workflow

| Step | Command / action | Result |
| --- | --- | --- |
| 1. Author | Write `report.md` with YAML front matter (`title`, `status`, `agent`, `version`, `sources`, optional `lang`, `review: true`, branding fields) | Structured report source |
| 2. Validate | `flowdoc check ./report.md --json` (add `--strict` to fail on warnings) | Diagnostics JSON with file, line, stable code, and hint |
| 3. Render | `flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json` | Self-contained report HTML/PDF/DOCX plus manifest and output hashes |
| 4. Present | `flowdoc slides ./deck.md --out ./deck --format html,pdf --manifest` | Self-contained slide deck and 16:9 PDF |
| 5. Preview / review | `flowdoc serve ./report.md --port 3000 --watch` | Live preview; reviews saved to `report.review.json` with stale detection |
| 6. Revise | Address `comment` and `sectionComments`, then `flowdoc diff ./report.v1.md ./report.md --out ./changes.html` | Human-readable diff page and structured diff data |

```shell
flowdoc check ./report.md --json
flowdoc report ./report.md --out ./report-out --format html,pdf,docx --manifest --json
flowdoc serve ./report.md --port 3000 --watch
flowdoc diff ./report.v1.md ./report.md --out ./changes.html
flowdoc slides ./deck.md --out ./deck --format html,pdf
```

## MCP tools

Run `flowdoc mcp` as a stdio MCP server:

```json
{
  "mcpServers": {
    "flowdoc": {
      "command": "npx",
      "args": ["-y", "@flowdoc/flowdoc", "mcp"]
    }
  }
}
```

| Tool | Purpose | Key inputs / behavior |
| --- | --- | --- |
| `check_report` | Validate a Markdown file, content directory, or inline `markdown` string | `path` or `markdown`, `allowRawHtml`, `strict`, `assetRoot` |
| `render_report` | Render HTML/PDF/DOCX report | `path` or `markdown`, `formats`, `out`, `theme`, `title`, `manifest`, `redact`, `offline`, `noScript`, `assetRoot`, `lang` |
| `render_slides` | Render a slide deck to HTML and/or landscape PDF | `path` or `markdown`, `formats`, `out`, `theme`, `title`, `manifest`, `offline`, `noScript`, `assetRoot`, `lang` |
| `preview_report` | Start a local live-reload preview server | `path` or `markdown`, `port`, `watch`, `theme`, `allowRawHtml`, `headingNumbers`, `playground` |
| `stop_preview` | Stop one preview or all previews | `url` (omit to stop all) |
| `list_templates` | List report templates | none |
| `get_template` | Read a template's `report.md`, README, and sample data | `name` |
| `diff_reports` | Compare two report versions structurally | `oldPath`, `newPath` |
| `read_review` | Read the saved human review JSON | `path`; returns `review`, `currentHash`, `stale` |

All render tools return outputs with `bytes` and `sha256`; report and slide tools return manifests when requested.

## Agent skill

flowdoc ships an Agent Skill in `skills/flowdoc/` for procedural guidance. Install it into a project:

```shell
flowdoc skill show                  # print SKILL.md
flowdoc skill path                  # packaged skill directory
flowdoc skill install               # copy to .claude/skills/flowdoc
flowdoc skill install --dir ./skills/flowdoc --force
```

| Surface | Best for | How it is consumed |
| --- | --- | --- |
| Agent skill | Teaching an agent when and how to author, validate, review, and deliver reports | `flowdoc skill install` copies `SKILL.md` + references into the agent's skills directory |
| MCP server | Runtime actions (validate, render, preview, review, diff, templates) | MCP client calls `flowdoc mcp` |
| `AGENTS.md` snippet | Lightweight project-level rules | Copy from `docs/agent-instructions.md` |
| Library API | Programmatic embedding in custom applications | Import from `@flowdoc/flowdoc` |

The skill is progressively disclosed: `SKILL.md` contains the workflow and routing, while `references/report-blocks.md` and `references/tools-and-review.md` hold block syntax and CLI/MCP/review details. Use the skill together with MCP when both are available.

## Copyable agent instructions

The repository includes [`docs/agent-instructions.md`](https://github.com/xinpascal/flowdoc/blob/master/docs/agent-instructions.md) as a ready-to-paste `AGENTS.md` / skill snippet. Recommended rules for any agent:

| Rule | How to apply |
| --- | --- |
| Lead with conclusions | Prefer [report blocks](../blocks/report-blocks.md) (`:::status`, `:::summary`, `:::metrics`, `:::actions`, `:::decision`, `:::risk`, `:::assumption`, `:::limitation`, `:::evidence`, `:::details`) over free-form prose |
| Make exhibits referenceable | Give figures, tables, and sources stable `id`s; cite with `[@fig:id]`, `[@tab:id]`, and `[@source:id]` |
| Keep HTML safe | Use safe formatting tags or rely on default sanitization; never include `<script>` or event handlers |
| Validate before render | Run `flowdoc check --json` after every edit; do not render with unresolved errors |
| Close the review loop | Use `review: true` when human approval is needed; read `report.review.json` / `read_review` and address every `sectionComments` item; re-request review if `stale` is true |
| Protect sensitive output | Use `--redact`, `--offline`, and `--asset-root`; use `--no-script` for strict offline handoff |

## Outputs

| Output | Produced by | Contents / notes |
| --- | --- | --- |
| `report.html` | `flowdoc report` | Single-file HTML with inlined CSS/JS/assets, Contents navigation, theme presets/toggle, CSP meta, and optional review form |
| `report.pdf` | `flowdoc report --format pdf` | Print layout generated from the same HTML; headers/footers and bookmarks |
| `report.docx` | `flowdoc report --format docx` | Word document with styled headings, Word TOC, embedded diagrams/images, and footer provenance |
| `report.manifest.json` | `flowdoc report --manifest` | Deterministic manifest with input/output SHA-256 hashes, metadata, and resolved options |
| `slides.html` / `slides.pdf` | `flowdoc slides` | Self-contained themed deck and 16:9 landscape PDF |
| `slides.manifest.json` | `flowdoc slides --manifest` | Deck metadata, options, slide count, and output hashes |
| `manifest.json` | `flowdoc build --manifest` | All input/output files under the content/output directories with bytes and SHA-256 |
| `<report>.review.json` | `flowdoc serve` review form | Human decision, reviewer, overall comment, `sectionComments`, source hash, timestamps, and stale detection |
| `changes.html` / `.json` | `flowdoc diff` | Version comparison as a self-contained themed page or structured JSON |

`flowdoc report --json` and MCP render tools also return outputs with `bytes` and `sha256`.

## Templates

`flowdoc init ./my-report --template <name>` scaffolds `report.md`, `README.md`, and any sample data (for example `results.csv` for the experiment template):

| Template | Best for | Highlights |
| --- | --- | --- |
| `status-report` | Periodic progress updates and stakeholder asks | Status, metrics, actions, decisions |
| `decision-memo` | Choosing between options with a named owner | Options, trade-offs, recommendation, decision |
| `research-report` | Research findings and evidence review | Question, findings, footnotes, evidence, next steps |
| `experiment-report` | Controlled experiments / A/B tests | Sample `results.csv`, bar chart, captioned table with xref |
| `code-review-report` | Agent-authored code reviews | Findings, verification, risks, required fixes |
| `incident-postmortem` | Post-incident review | Timeline, root cause, impact, owned follow-up actions |
