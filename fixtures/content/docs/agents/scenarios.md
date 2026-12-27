---
title: Scenarios
description: Scenario gallery and survey of agent workflows where flowdoc's report and review layer fits.
order: 8
---

**Placeholder survey.** The scenarios below describe agent loops across engineering, business, and professional work where flowdoc can act as the human-facing report, review, and approval layer. They are prompts for future worked examples, not complete implementations.

## Scenario gallery

:::gallery
- [![AI-native SDLC](../images/scenarios/ai-native-sdlc.svg)](./ai-native-sdlc.md)
  Stage reports and approval gates across requirements, design, verification, and release.
- [![Deep research agents](../images/scenarios/deep-research.svg)](#deep-research)
  Sources, citations, assumptions, and limitations for research briefs.
- [![Coding and SWE agents](../images/scenarios/coding-swe.svg)](#coding-swe)
  Feature and code review reports attached to PRs with approval gates.
- [![Data and experiment agents](../images/scenarios/data-experiment.svg)](#data-experiment)
  Metrics, charts, limitations, and rollout or stop decisions.
- [![Chip and hardware development](../images/scenarios/chip-development.svg)](#chip-development)
  Verification summaries, coverage metrics, waiver risks, and sign-off evidence.
- [![Multi-agent orchestration](../images/scenarios/multi-agent.svg)](#multi-agent)
  Consolidated decision memos linking specialist findings and evidence.
- [![Business and market strategy](../images/scenarios/business-strategy.svg)](#business-strategy)
  Market signals, options, risks, and investment decisions.
- [![Legal and compliance review](../images/scenarios/legal-compliance.svg)](#legal-compliance)
  Structured review memos with obligations, risks, evidence, and sign-off.
- [![Healthcare and life sciences](../images/scenarios/healthcare-life-sciences.svg)](#healthcare-life-sciences)
  Literature and clinical review summaries with explicit limitations and expert gates.
- [![Education and training](../images/scenarios/education-training.svg)](#education-training)
  Curriculum, assessment, and learner-progress reports for educators.
:::

## Engineering and technical scenarios

| Scenario | Agent loop trigger | flowdoc deliverable | Human gate |
| --- | --- | --- | --- |
| [Deep research agent](#deep-research) | Question → source gathering → synthesis | Research report with evidence, citations, open questions | Approved findings / follow-up research |
| [Coding and SWE agent](#coding-swe) | Issue → implementation → tests → review | Code review report or feature status in PR artifacts | Review approval before merge |
| [Data and experiment agent](#data-experiment) | Hypothesis → analysis → evaluation | Experiment report with charts, metrics, limitations | Rollout or stop decision |
| SRE / operations agent | Incident → investigation → mitigation | Incident postmortem or operations status report | Confirmed timeline, owners, follow-ups |
| [Multi-agent orchestrator](#multi-agent) | Specialists produce findings → coordinator merges | Consolidated decision memo with per-team evidence | Decision owner approval |
| Robotics / simulation agent | Simulation batch → metrics → failure analysis | Evaluation report with charts, risks, limitations | Release or field-test gate |
| [Chip and hardware development](#chip-development) | RTL/software changes → simulation and verification runs → readiness review | Verification/sign-off report with metrics, coverage charts, waivers, and evidence | Sign-off decision for next phase or tapeout |
| Scientific / lab automation | Experiment plan → instrument runs → analysis | Research/experiment report with sources and diffs | Next experiment or safety approval |

## Business, society, and professional scenarios

| Scenario | Agent loop trigger | flowdoc deliverable | Human gate |
| --- | --- | --- | --- |
| [Business and market strategy](#business-strategy) | Market signals → competitive analysis → recommendation | Strategy/decision memo with metrics, options, risks | Executive / investment approval |
| [Legal and compliance review](#legal-compliance) | Contract or policy review → obligations and risks → recommendation | Review memo with evidence, assumptions, limitations | Licensed reviewer / compliance sign-off |
| [Healthcare and life sciences](#healthcare-life-sciences) | Literature or clinical data synthesis → safety review → recommendation | Review report with sources, metrics, limitations | Qualified clinician / safety board approval |
| [Education and training](#education-training) | Curriculum or assessment data → analysis → plan | Curriculum/assessment report with metrics and actions | Educator / academic board approval |
| Financial analysis and compliance | Portfolio or audit analysis → risk checks → recommendation | Decision memo with limitations and evidence trail | Human approver sign-off |
| Sales and account planning | Account history → opportunity analysis → plan | Account plan / QBR report with actions and risks | Account owner approval |
| Marketing and campaign review | Campaign results → channel analysis → recommendation | Campaign report with charts, metrics, next actions | Marketing lead approval |
| Product and user research | Interviews and usage data → synthesis → opportunity | Research report with evidence, assumptions, decision | Product owner prioritization |
| Public sector and grant review | Applications or policy evidence → evaluation → recommendation | Review brief with scoring, conflicts, limitations | Review panel / grant officer |
| Supply chain and procurement | Vendor and risk data → comparison → recommendation | Evaluation memo with scorecard, risks, terms | Procurement sign-off |
| ESG and sustainability reporting | Metrics collection → analysis → disclosure draft | Sustainability report with metrics, evidence, limitations | Sustainability / legal review |
| HR and workforce planning | Team and hiring data → evaluation → plan | Debrief or workforce plan with limitations and actions | Hiring manager / HR review |

## Shared report pattern

| Building block | Why it matters for high-stakes and non-engineering scenarios |
| --- | --- |
| `summary` + `decision` | Lead with the conclusion and the exact action or approval requested |
| `metrics` + `table` / `chart` | Quantify the analysis consistently across HTML/PDF/DOCX |
| `evidence` + `sources` with `id` | Preserve traceability and citations |
| `risk` / `assumption` / `limitation` | Make uncertainty, missing data, and scope boundaries explicit |
| `review: true` + section comments | Capture expert feedback and tie approval to the reviewed source hash |

## Deep research agents {#deep-research}

A research agent gathers sources, weighs evidence, and writes a brief for an expert. flowdoc gives the result a stable structure: `summary` conclusions, `sources` with `id`s and `[@source:id]` citations, `assumption` and `limitation` callouts, and `details` for supporting notes. The human gate decides whether to accept the findings or request a deeper pass.

## Coding and SWE agents {#coding-swe}

A coding agent finishes an issue, runs tests, and needs review before merge. A short feature report or `code-review-report` pairs `status`, `metrics` (tests/build), `risk`, and a `decision` block. Attach the report HTML or manifest to the PR; use `review: true` to capture approval, section comments, and stale-review checks.

## Data and experiment agents {#data-experiment}

An analysis agent explores a dataset or runs an A/B test and must make uncertainty visible. The report combines `metrics`, inline or CSV-backed `chart`s (`bar`, `line`, `pie`, `progress`, `heatmap`), captioned `table`s with cross-references, and explicit `limitation` / `decision` blocks. The gate is rollout, iterate, or stop.

## Multi-agent orchestration {#multi-agent}

Specialist agents produce findings in parallel while a coordinator synthesizes them. Each specialist can emit its own report; the coordinator produces a consolidated `decision-memo` whose summary and decisions link to specialist `sources` or evidence. Keep the final human decision in one report so approval is attached to a single `reportHash`.

## Chip and hardware development {#chip-development}

Chip, hardware, and software co-verification flows are an extended version of the high-stakes pattern. flowdoc is the **reporting, review, and sign-off layer**; simulation, EDA, regression, formal verification, and coverage tools remain the source of truth.

| Domain activity | Owner | flowdoc role |
| --- | --- | --- |
| Simulation, formal verification, coverage collection | EDA and verification tools | Not replaced |
| Regression result aggregation | Verification scripts / CI | Formats metrics, tables, charts, and limitations into a reviewable report |
| Verification sign-off and waiver review | Verification and design leads | Collects structured decisions, section comments, and approval JSON tied to report hash |
| Audit trail | Release/sign-off process | Manifest hashes, versions, diffs, and offline HTML/PDF/DOCX deliverables |

| Report section | Content |
| --- | --- |
| Front matter | `status: needs-review` or `needs-decision`, agent/run ID, version, audience, sources |
| Summary / status | Pass/fail headline, coverage status, open waivers |
| Metrics | Regression pass rate, functional coverage, assertion coverage, known failures |
| Charts | Coverage progress, failure trend, heatmap across blocks/tests |
| Risk / assumption / limitation | Unverified corners, environment constraints, waiver scope |
| Evidence | Links to run IDs, logs, waveforms, or artifact paths |
| Decision | Sign-off question with named owner |

Use `--offline`, `--redact`, and `--asset-root` when reports contain proprietary data or must stay inside a secure environment. Keep large raw logs outside the report and link them through `sources` and `evidence`; compare verification runs with `flowdoc diff`, and treat approved review JSON plus the manifest hash as the sign-off record for that exact revision.

## Business and market strategy {#business-strategy}

Strategy work benefits from an explicit option comparison rather than a prose recommendation. A strategy report typically combines `summary` (recommendation), `metrics` (market size, growth, unit economics), `table` (options/trade-offs), `risk` and `assumption` callouts, and a `decision` block naming the approver. Keep assumptions about market data visible and attach sources for every external number.

## Legal and compliance review {#legal-compliance}

A legal or compliance agent can prepare a review memo, but it must not present generated analysis as legal advice. Use `sources` for contract clauses and policies, `evidence` for cited excerpts, and `risk` / `limitation` blocks for jurisdiction, ambiguity, and missing information. Route the report through `review: true` and require a qualified human reviewer; use `--redact` and `--asset-root` for confidential material.

## Healthcare and life sciences {#healthcare-life-sciences}

Healthcare and life-science workflows are safety-critical: an agent can synthesize literature, summarize trial data, or prepare a review packet, while qualified clinicians or review boards keep the decision. Reports should lead with `status` and `summary`, separate evidence quality from recommendations, and use `limitation` blocks for study size, population, and data gaps. Do not include identifiable patient data in Markdown; use aggregated metrics and redaction.

## Education and training {#education-training}

Education agents can synthesize curriculum standards, analyze assessment results, and propose learning plans. Use `metrics` and `chart`s for aggregate outcomes, `actions` for next teaching steps, and `limitation` for sample size or missing student data. Student-level data should stay out of shared reports unless the deployment environment and policy allow it; educators remain the decision makers.

## How to pick a scenario

| If your loop has... | Start with... |
| --- | --- |
| One clear artifact and a short feedback cycle | [Simple web app loop](./simple-web-app-loop.md) |
| Multiple stages with approvals between them | [AI-native SDLC](./ai-native-sdlc.md) |
| High-stakes domain tools and long runs | This page's chip/hardware pattern + `--offline`, `--manifest`, `diff` |
| Many agents producing partial findings | A parent report whose blocks summarize decisions and `evidence` links to specialist reports |
| A non-engineering domain with expert reviewers | The shared report pattern above + a human approval gate |

For high-stakes domains, keep a human decision gate, preserve report hashes/manifests, and avoid placing secrets in Markdown. Worked examples for research, business, legal, healthcare, education, and multi-agent loops are planned.
