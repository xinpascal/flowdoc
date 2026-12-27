# Flowdoc report instructions (AGENTS.md snippet)

Copy the following into your project's `AGENTS.md` or agent skill when the agent produces reports for humans with flowdoc.

## Producing a flowdoc report

1. Write `report.md` with YAML front matter: `title`, `status` (`draft` | `needs-review` | `needs-decision` | `approved` | `blocked`), `agent` (`name`/`model`/`runId`), `version`, `audience`, `confidence`, `sources`. Add `review: true` when human approval is needed, and optional `organization`/`logo`/`footer` for branding.
2. Put the conclusion first using report blocks: `:::status`, `:::summary`, `:::metrics`, `:::actions`, `:::decision`, `:::risk`, `:::assumption`, `:::limitation`, `:::evidence`, `:::details`.
3. Use `:::datatable`/`:::chart` with CSV or JSON files for data, and `:::figure` / `:::table` with stable `id`s plus `[@fig:id]` / `[@tab:id]` references for numbered exhibits.
4. Validate with `flowdoc check report.md --json`. Fix all errors before rendering. Keep raw HTML limited to safe formatting tags (it is sanitized by default); never include `<script>` or event handlers.
5. Render with:

   ```sh
   flowdoc report report.md --out report-out --format html,pdf,docx --manifest --json
   ```

   Use `--no-script` for strict offline handoff. For presentations, split slides with `---` and run `flowdoc slides deck.md --out deck --format html,pdf`.
6. To request human feedback, run `flowdoc serve report.md --watch` and tell the reviewer to use the review form. Read the result from `report.review.json` (or the MCP `read_review` tool). Address the overall `comment` and every entry in `sectionComments`.
7. After revising, compare versions with `flowdoc diff old.md report.md --out changes.html` and summarize what changed.

## MCP server

Configure `flowdoc mcp` (stdio). Tools: `check_report`, `render_report`, `render_slides`, `preview_report`, `stop_preview`, `list_templates`, `get_template`, `diff_reports`, `read_review`. Report, slide, check, and preview tools accept either `path` or an inline `markdown` string.

## Rules

- Never claim a render succeeded without checking `flowdoc check --json` and the renderer's `--json` output.
- Do not put secrets, tokens, or credentials in report Markdown, data files, or front matter.
- Prefer concise, evidence-backed statements over long narrative sections; put supporting detail in `:::details` or `:::evidence`.
- Review JSON is written next to the source Markdown; do not commit it unless your process requires it.
