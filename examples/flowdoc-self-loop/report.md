---
title: "Agent report templates and manifest"
description: "Feature report for the flowdoc agent reporting iteration"
agent:
  name: "coding-agent"
  model: "sonnet-5"
  runId: "flowdoc-iter-2026-12-27"
status: "needs-review"
audience: "Flowdoc maintainers"
version: "v1"
confidence: "high"
review: true
sources:
  - id: design
    title: "Agent report design draft"
    href: "https://github.com/xinpascal/flowdoc/blob/master/docs/design/agent-report.md"
---

:::status state="needs-review"
Implementation and documentation are ready for maintainer review.
:::

:::summary
- Added report templates with README guidance and sample data.
- Added deterministic manifest output with input/output hashes.
- Updated agent documentation with workflow overviews, tables, and diagrams.
:::

:::metrics
| Check | Result |
| --- | --- |
| TypeScript typecheck | Pass |
| Test suite | 20 files / 110 tests pass |
| Fixture docs check | 0 diagnostics |
:::

## Verification

- Ran `npm run typecheck`, `npm test`, and `flowdoc check fixtures/content`.
- Rendered every template to HTML through the test suite.

:::evidence
- Test suite output
- Manifest hashes for generated report artifacts
:::

:::limitation
Worked examples for multi-stage SDLC and hardware verification loops are still outlined rather than fully runnable.
:::

:::decision owner="Flowdoc maintainer"
Approve the iteration for merge, or request changes?
:::
