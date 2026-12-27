# Flowdoc report instructions (AGENTS.md snippet)

Copy the following into your project's `AGENTS.md` when the agent produces reports for humans with flowdoc. For a fuller, progressively loaded skill, install the packaged skill with `flowdoc skill install` (default: `.claude/skills/flowdoc`).

## Producing a flowdoc report

1. Write `report.md` with YAML front matter: `title`, `status` (`draft` | `needs-review` | `needs-decision` | `approved` | `blocked`), `agent` (`name`/`model`/`runId`), `version`, `audience`, `confidence`, `lang`, `sources` (use `id`/`title`/`href` entries for citations). Add `review: true` when human approval is needed, and optional `organization`/`logo`/`footer` for branding.
2. Put the conclusion first using report blocks: `:::status`, `:::summary`, `:::metrics`, `:::actions`, `:::decision`, `:::risk`, `:::assumption`, `:::limitation`, `:::evidence`, `:::details`.
3. Use `:::datatable`/`:::chart` (CSV/TSV/JSON `src` or inline Markdown table; `bar`/`line`/`pie`/`progress`/`heatmap`) for data; give `:::figure` / `:::table` stable `id`s and reference them with `[@fig:id]` / `[@tab:id]`; cite front matter sources with `[@source:id]`.
4. Validate with `flowdoc check report.md --json` (add `--strict` to fail on warnings). Fix all errors before rendering. Keep raw HTML limited to safe formatting tags (it is sanitized by default); never include `<script>` or event handlers. Use `--redact '<regex>'` for secrets, `--offline` to block remote images, and `--asset-root <dir>` when referencing assets outside the report directory.
5. Render with:

   ```sh
   flowdoc report report.md --out report-out --format html,pdf,docx --manifest --json
   ```

   Use `--no-script` for strict offline handoff. For presentations, split slides with `---` and run `flowdoc slides deck.md --out deck --format html,pdf --manifest` (front matter `sources` appear as a final Sources slide).
6. To request human feedback, run `flowdoc serve report.md --watch` and tell the reviewer to use the review form. Read the result from `report.review.json` (or the MCP `read_review` tool). Address the overall `comment` and every entry in `sectionComments`; if `stale` is true, request a fresh review after edits.
7. After revising, compare versions with `flowdoc diff old.md report.md --out changes.html` and summarize what changed.
8. For programmatic use, `@flowdoc/flowdoc` exports `renderReport`, `checkReport`, `renderSlides`, `buildProject`, `diffReports`, `getTemplate`, `listTemplates`, `initProject`, `registerBlockPlugin`, and `loadBlockPlugins`; the helpers accept a path or `{ markdown }`.

## MCP server

Configure `flowdoc mcp` (stdio). Tools: `check_report`, `render_report`, `render_slides`, `preview_report`, `stop_preview`, `list_templates`, `get_template`, `diff_reports`, `read_review`. Report, slide, check, and preview tools accept either `path` or an inline `markdown` string.

## Rules

- Never claim a render succeeded without checking `flowdoc check --json` and the renderer's `--json` output.
- Do not put secrets, tokens, or credentials in report Markdown, data files, or front matter. Redaction is best-effort; review rendered output before sharing.
- Local images, logos, and data sources must stay inside the asset root (report directory by default); widen it explicitly with `--asset-root` only for trusted paths.
- Prefer concise, evidence-backed statements over long narrative sections; put supporting detail in `:::details` or `:::evidence`.
- Review JSON is written next to the source Markdown; do not commit it unless your process requires it.
