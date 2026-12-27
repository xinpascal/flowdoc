---
title: Solution packs
description: Planned scenario bundles that combine blocks, templates, themes, review conventions, and agent guidance.
order: 5
---

**Status: planned.** Solution packs are the planned layer above individual blocks and plugins. They package everything needed for a scenario, rather than exposing a single block or template in isolation. No pack installer or registry is implemented yet; the structure below describes the intended direction.

## Where solution packs fit

| Layer | Example | Relationship |
| --- | --- | --- |
| Block | `:::metrics`, `:::timeline` | Content unit used inside report Markdown |
| Plugin | `@acme/flowdoc-blocks` | Code package that provides custom blocks |
| Block Kit | Official timeline/scorecard/timeline-style blocks | Curated collection of reusable blocks |
| Solution Pack | SDLC pack, research pack | Bundles blocks/plugins with templates, theme, review rules, agent guidance, and CI scripts |

## Intended pack structure

```text
solution-pack/
  manifest.json        # name, version, compatibility, dependencies
  templates/           # report.md templates for the scenario
  blocks/              # optional: scenario-specific blocks or plugin refs
  themes/              # optional: branding and embedded font files
  review/              # review/decision field conventions
  agent/               # AGENTS.md / skill snippet and MCP config examples
  ci/                  # check --strict, manifest, artifact examples
  docs/                # usage, examples, scope, and limitations
```

| Pack part | Purpose |
| --- | --- |
| Templates | Start a report quickly with the right front matter and report blocks |
| Blocks/plugins | Add components specific to the scenario while reusing the Block SDK |
| Themes | Apply branding, typography, and embedded fonts consistently |
| Review conventions | Define what `approved` / `changes-requested` means and which sections need comments |
| Agent guidance | Give agents the loop steps, validation commands, and review handoff rules |
| CI examples | Enforce `flowdoc check --strict`, capture manifests, and publish artifacts |

## Candidate packs

| Pack | Example reports | Primary human gate |
| --- | --- | --- |
| Software SDLC | Decision memo, feature status, code review, release note | Merge or release approval |
| Research | Research report with evidence, citations, assumptions | Accept findings / follow-up research |
| Data and experiments | Experiment report with charts, metrics, limitations | Rollout, iterate, or stop |
| Incident response | Incident postmortem with timeline, actions, owners | Confirm follow-up ownership |
| High-stakes domain workflows | Verification/sign-off reports with offline artifacts and manifest hashes | Formal sign-off decision |

See [Examples and workflows](../agents/overview.md) for current runnable pilots and scenario placeholders.

## Related

- [Blocks overview](./overview.md)
- [Block SDK and plugins](./sdk.md)
- [Block gallery](./gallery.md)
- [Report blocks reference](./report-blocks.md)
- [Agent integration](../agents/agent-integration.md)
