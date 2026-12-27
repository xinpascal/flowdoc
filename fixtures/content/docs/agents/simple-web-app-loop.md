---
title: Simple web app loop
description: Embed flowdoc in a small web tool development loop, from feature work to human approval.
order: 5
---

**Pilot status: runnable.** This example follows a small tool app through one feature change: add CSV export. The agent implements and tests the feature, writes a feature report, validates it, and asks a maintainer to review the result before merge.

## Loop

```mermaid
flowchart LR
  A["Feature<br/>request"] --> B["Implement<br/>+ tests"]
  B --> C["Write<br/>report"]
  C --> D{"check &<br/>review"}
  D -- errors --> C
  D -- ok --> E["Merge"]
```

## Files and commands

The sample report lives at `examples/simple-web-app-loop/report.md`.

| Step | Command / action | Output |
| --- | --- | --- |
| Validate | `flowdoc check report.md --strict --json` | Zero diagnostics before review |
| Render | `flowdoc report report.md --out report-out --format html,pdf,docx --manifest` | `report.html`, `report.pdf`, `report.docx`, `report.manifest.json` |
| Review | `flowdoc serve report.md --port 3000 --open` | Preview URL and review form |
| Revise | Edit `report.md`, then `flowdoc diff report.md report.md` against the previous version | `changes.html` or structured JSON |
| Verify | Compare `report.manifest.json` output hashes with the delivered files | Traceable deliverable set |

The sample report uses `status: needs-review`, `review: true`, a decision block, metrics, and a risk block. It is intentionally short: a feature report should let the maintainer decide in under a minute.

## MCP call sequence

| Agent action | MCP tool | Result |
| --- | --- | --- |
| Validate the draft | `check_report` with `path` | `{ ok, diagnostics }` |
| Render deliverables | `render_report` with `formats`, `out`, `manifest: true` | Output list with hashes and manifest path |
| Start human review | `preview_report` with `path`, `watch: false` | Preview URL |
| Wait for feedback | Poll `read_review` with `path` | `review`, `currentHash`, `stale` |
| Compare revisions | `diff_reports` with `oldPath`, `newPath` | Metadata/block/line changes |

## Human gate

When the maintainer clicks **Request changes**, the agent reads `report.review.json` (or MCP `read_review`) and addresses the overall `comment` plus every `sectionComments` entry. If the report is edited afterwards, `stale` becomes `true` and the agent should request a fresh review before merging.

When the maintainer clicks **Approve**, the loop can continue to merge or the next feature. The approval is tied to the reviewed source via `reportHash`.

## What to copy into your agent

- Add `docs/agent-instructions.md` to your project's `AGENTS.md` or agent skill.
- Keep the report small and decision-oriented: status, summary, metrics, risks, and the requested action.
- Make `flowdoc check --json` a mandatory step before rendering.
- Use `review: true` when a human decision is required; use plain status reports when no approval gate is needed.

## Boundaries

This example covers reporting and review. The agent framework still owns planning, editing code, running tests, and deciding what to do after approval. For a multi-stage engineering process, see [AI-native SDLC](./ai-native-sdlc.md).
