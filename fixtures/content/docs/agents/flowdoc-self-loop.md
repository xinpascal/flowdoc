---
title: Flowdoc self-loop
description: Dogfooding flowdoc by using its own report, review, and diff loop for feature changes.
order: 6
---

**Pilot status: runnable.** Maintainers of flowdoc can use flowdoc itself to report feature work, collect review comments, and compare revisions. This is the most direct test of whether the agent workflow is actually pleasant to use.

## Loop

```mermaid
flowchart LR
  A["Idea"] --> B["Implement<br/>+ test"]
  B --> C["Write<br/>report"]
  C --> D{"check &<br/>review"}
  D -- errors --> C
  D -- ok --> E["Merge"]
```

## Feature report sample

The repository includes a sample at `examples/flowdoc-self-loop/report.md`.

| Report section | Flowdoc self-loop content |
| --- | --- |
| Front matter | `status: needs-review`, agent/run ID, version, `review: true` |
| Summary | What changed and why |
| Metrics | Test files/tests passed, check diagnostics, bundle/build status |
| Evidence | Commands run and documentation links |
| Risk / limitation | Compatibility or follow-up notes |
| Decision | Confirm merge or request changes |

## Commands

```shell
flowdoc check examples/flowdoc-self-loop/report.md --strict --json
flowdoc report examples/flowdoc-self-loop/report.md --out /tmp/flowdoc-self-report --format html,pdf,docx --manifest
flowdoc serve examples/flowdoc-self-loop/report.md --port 3000 --open
```

Use `flowdoc diff` when a review comment leads to a revision, and attach the resulting `report.manifest.json` or git commit to the change.

## Why this pilot matters

| Goal | What the self-loop verifies |
| --- | --- |
| Real feedback | Do review comments and section comments capture the feedback maintainers actually give? |
| Friction check | Are `check`, `render`, `serve`, `read_review`, and `diff` quick enough inside a real feature loop? |
| Documentation accuracy | Does the example report use only features that work in the current release? |
| Dogfooding output | The report itself is rendered by flowdoc, so every run exercises its own output path |
