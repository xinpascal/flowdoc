---
title: Hardware verification
description: Placeholder pattern for chip, hardware, and software verification sign-off workflows.
order: 5
---

**Placeholder / domain pattern.** This page outlines how flowdoc can fit into complex chip and hardware/software co-verification flows. flowdoc is the **reporting, review, and sign-off layer**; simulation, EDA, regression, and coverage tools remain the source of truth.

## Where flowdoc fits

```mermaid
flowchart LR
  A["EDA runs"] --> B["Summarize<br/>results"]
  B --> C["Verification<br/>report"]
  C --> D["Review and<br/>sign-off"]
  D --> E["Next phase<br/>gate"]
```

| Domain activity | Owner | flowdoc role |
| --- | --- | --- |
| Simulation, formal verification, coverage collection | EDA and verification tools | Not replaced |
| Regression result aggregation | Verification scripts / CI | Formats metrics, tables, charts, and limitations into a reviewable report |
| Verification sign-off and waiver review | Verification and design leads | Collects structured decisions, section comments, and approval JSON tied to report hash |
| Audit trail | Release/sign-off process | Manifest hashes, versions, diffs, offline HTML/PDF/DOCX deliverables |

## Planned report structure

| Section | Content |
| --- | --- |
| Front matter | `status: needs-review` or `needs-decision`, agent/run ID, version, audience, sources |
| Summary / status | Pass/fail headline, coverage status, open waivers |
| Metrics | Regression pass rate, functional coverage, assertion coverage, known failures |
| Charts | Coverage progress, failure trend, heatmap across blocks/tests |
| Risk / assumption / limitation | Unverified corners, environment constraints, waiver scope |
| Evidence | Links to run IDs, logs, waveforms, or artifact paths |
| Decision | Sign-off question with named owner |

## Domain-specific requirements

- Use `--offline`, `--redact`, and `--asset-root` when reports contain proprietary data or must stay inside a secure environment.
- Keep large raw logs outside the report; link to them through `sources` and `evidence` with stable ids.
- Use `flowdoc diff` between verification runs or report revisions to make regressions and fixes visible.
- Treat human `approved` review JSON plus manifest hash as the sign-off record for that exact report revision.

A full worked example with sample metrics and sign-off templates is planned.
