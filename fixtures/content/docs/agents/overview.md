---
title: Examples and workflows
description: How to embed flowdoc in simple and complex agent loops, with runnable pilots and domain patterns.
order: 4
---

flowdoc works best as the **report, review, and delivery stage** inside an agent loop. These examples show where that stage fits, from a small feature update to multi-stage engineering workflows.

## The embedded loop

```mermaid
flowchart LR
  A["Agent writes<br/>report"] --> B{"check<br/>--json"}
  B -- errors --> A
  B -- ok --> C["Render &<br/>review"]
  C --> D["Human gate"]
  D --> E["Revise or<br/>continue"]
```

| Loop phase | Agent action | flowdoc surface | Output / gate |
| --- | --- | --- | --- |
| Validate | Check Markdown before delivering | `flowdoc check --json --strict` / MCP `check_report` | Stable diagnostics and hints |
| Deliver | Render report or presentation | `flowdoc report` / `flowdoc slides` / MCP render tools | HTML/PDF/DOCX, deck, `sha256`, optional manifest |
| Review | Ask a human to approve or request changes | `flowdoc serve` / MCP `preview_report` + `read_review` | `<report>.review.json` with `decision`, `comment`, `sectionComments`, `stale` |
| Revise | Compare versions and address comments | `flowdoc diff` / MCP `diff_reports` | Text/HTML/JSON diff plus updated report |

## Scenario gallery

:::gallery
- [![Simple web app loop](../images/scenarios/simple-web-app-loop.svg)](./simple-web-app-loop.md)
  Feature report, strict check, and human review gate in a small web app loop.
- [![Flowdoc self-loop](../images/scenarios/flowdoc-self-loop.svg)](./flowdoc-self-loop.md)
  Dogfooding the report, review, and diff loop while maintaining flowdoc itself.
- [![AI-native SDLC](../images/scenarios/ai-native-sdlc.svg)](./ai-native-sdlc.md)
  Stage reports and approval gates across requirements, design, verification, and release.
- [![Deep research agents](../images/scenarios/deep-research.svg)](./frontier-scenarios.md#deep-research)
  Sources, citations, assumptions, and limitations for research briefs.
- [![Coding and SWE agents](../images/scenarios/coding-swe.svg)](./frontier-scenarios.md#coding-swe)
  Feature and code review reports attached to PRs with approval gates.
- [![Data and experiment agents](../images/scenarios/data-experiment.svg)](./frontier-scenarios.md#data-experiment)
  Metrics, charts, limitations, and rollout or stop decisions.
- [![Chip and hardware development](../images/scenarios/chip-development.svg)](./frontier-scenarios.md#chip-development)
  Verification summaries, coverage metrics, waiver risks, and sign-off evidence.
- [![Multi-agent orchestration](../images/scenarios/multi-agent.svg)](./frontier-scenarios.md#multi-agent)
  Consolidated decision memos linking specialist findings and evidence.
:::

## Example tiers

| Tier | Status | Page | What it demonstrates |
| --- | --- | --- | --- |
| Pilot (runnable) | Ready | [Simple web app loop](./simple-web-app-loop.md) | Feature report in a small web tool development loop |
| Pilot (runnable) | Ready | [Flowdoc self-loop](./flowdoc-self-loop.md) | Using flowdoc to report and review its own feature changes |
| Pattern guide | Outline | [AI-native SDLC](./ai-native-sdlc.md) | Stage gates across requirements, design, implementation, verification, and release |
| Frontier scenarios | Placeholder | [Frontier AI-native scenarios](./frontier-scenarios.md) | Where report/review artifacts fit in research, coding, data, chip/hardware development, multi-agent, and other loops |

## What flowdoc owns — and what it does not

| Owns | Does not own |
| --- | --- |
| Structured report authoring (`front matter` + report blocks) | Agent planning, tool selection, or orchestration |
| Deterministic HTML/PDF/DOCX/slides rendering | Domain computation such as EDA, simulations, tests, or analysis |
| Validation diagnostics, manifests, hashes, and diffs | Long-running domain job execution or artifact storage systems |
| Human review and approval artifacts (`review.json`) | Business approval policy or identity management |

## Pilot files

The two runnable pilots have sample reports in the repository under `examples/`:

```text
examples/simple-web-app-loop/report.md
examples/flowdoc-self-loop/report.md
```

Each sample can be validated and rendered directly:

```shell
flowdoc check examples/simple-web-app-loop/report.md --strict --json
flowdoc report examples/simple-web-app-loop/report.md --out /tmp/simple-web-report --format html,pdf,docx --manifest
```
