---
title: AI-native SDLC
description: Pattern outline for embedding flowdoc report and review gates across a software delivery lifecycle.
order: 4
---

**Pattern outline.** This page describes where flowdoc fits in a multi-stage, agent-driven software development lifecycle. A runnable multi-agent sample is planned; the gate model below can already be implemented with the current CLI/MCP tools.

## Stage gates

```mermaid
flowchart LR
  A["Scope &<br/>design"] --> B["Implement<br/>+ test"]
  B --> C["Verify"]
  C --> D["Release<br/>gate"]
  D --> E["Operate &<br/>postmortem"]
```

| Stage | Report / template | Blocking human gate | Evidence attached |
| --- | --- | --- | --- |
| Requirements | Status or research report | Scope accepted (`approved`) | Source links, assumptions, open questions |
| Design | `decision-memo` | Decision approved (`needs-decision` → `approved`) | Options, trade-offs, recommendation, risks |
| Implementation | `status-report` / `code-review-report` | Review approved (`needs-review` → `approved`) | Diff, test metrics, verification notes |
| Verification | `experiment-report` / verification summary | Results accepted | Charts, tables, captions, limitations, raw data |
| Release | Release/decision memo | Release approved (`needs-decision` → `approved`) | Manifest hashes, rollback plan, risks |
| Post-release | `incident-postmortem` | Follow-up owners confirmed | Timeline, root cause, actions, limitations |

## Embedding pattern

| Pattern piece | Recommended flowdoc usage |
| --- | --- |
| Agent writes stage report | Front matter `status`, `agent`, `version`, `sources`; blocks for summary, metrics, risks, decision |
| Automatic quality gate | `flowdoc check --strict --json`; fail CI on errors or warnings |
| Human approval | `review: true`; agent reads `report.review.json` or MCP `read_review` |
| Prevent stale approval | Check `reportHash` / `stale`; require fresh review after edits |
| Traceable artifacts | `--manifest` with input/output SHA-256 hashes; keep manifest with CI artifacts |
| Review changes | `flowdoc diff old.md new.md --out changes.html` or `--json` |

## Planned runnable example

A future example will wire these stages with a small agent orchestrator:

1. Plan and design with a decision memo.
2. Implement in a branch and produce an implementation status report.
3. Run verification and render an experiment/verification report.
4. Require an approved review JSON before the release step.
5. Produce a post-release report and diff against the planned metrics.

For now, use the [templates](./../agents/agent-integration.md#templates) and the [simple web app loop](./simple-web-loop.md) as building blocks.
