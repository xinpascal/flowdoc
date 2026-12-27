---
title: Frontier AI-native scenarios
description: Placeholder survey of emerging agent workflows where flowdoc's report and review layer can help.
order: 6
---

**Placeholder survey.** The scenarios below describe frontier AI-native loops where flowdoc can act as the human-facing report and approval layer. They are prompts for future worked examples, not complete implementations.

| Scenario | Agent loop trigger | flowdoc deliverable | Human gate |
| --- | --- | --- | --- |
| Deep research agent | Question → source gathering → synthesis | Research report with evidence, citations, open questions | Approved findings / follow-up research |
| Coding / SWE agent | Issue → implementation → tests → review | Code review report or feature status (HTML/PDF in PR artifacts) | Review approval before merge |
| Data / experiment agent | Hypothesis → analysis → evaluation | Experiment report with charts, metrics, limitations | Rollout or stop decision |
| SRE / operations agent | Incident → investigation → mitigation | Incident postmortem or operations status report | Confirmed timeline, owners, follow-ups |
| Multi-agent orchestrator | Specialists produce findings → coordinator merges | Consolidated decision memo with per-team evidence | Decision owner approval |
| Robotics / simulation agent | Simulation batch → metrics → failure analysis | Evaluation report with charts, risks, limitations | Release or field-test gate |
| Scientific / lab automation | Experiment plan → instrument runs → analysis | Research/experiment report with sources and diffs | Next experiment or safety approval |
| Finance / compliance review | Policy analysis → risk checks → recommendation | Decision memo with limitations and evidence trail | Human approver sign-off |

## How to pick a scenario

| If your loop has... | Start with... |
| --- | --- |
| One clear artifact and a short feedback cycle | [Simple web app loop](./simple-web-loop.md) |
| Multiple stages with approvals between them | [AI-native SDLC](./ai-native-sdlc.md) |
| High-stakes domain tools and long runs | [Hardware verification](./hardware-verification.md) pattern + `--offline`, `--manifest`, `diff` |
| Many agents producing partial findings | A parent report whose blocks summarize decisions and `evidence` links to specialist reports |

For high-stakes domains, keep a human decision gate, preserve report hashes/manifests, and avoid placing secrets in Markdown. Worked examples for research and multi-agent loops are planned.
