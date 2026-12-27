---
title: "Experiment Report"
description: "Hypothesis, method, results, and interpretation for a controlled experiment"
agent:
  name: "experiment-agent"
generatedAt: "2026-12-27T10:00:00+08:00"
status: "needs-review"
audience: "Product and data team"
version: "v1"
confidence: "medium"
review: true
sources:
  - title: "Experiment results dataset"
    href: "./results.csv"
---

:::status state="needs-review"
Results are ready for review; confirm the interpretation before rollout.
:::

:::summary
- Variant A lifted conversion by +2.4 percentage points over control.
- The result is consistent across desktop and mobile cohorts.
- Recommend a targeted rollout while monitoring guardrail metrics.
:::

:::metrics
| Metric | Control | Variant A | Change |
| --- | ---: | ---: | ---: |
| Conversion rate | 12.4% | 14.8% | +2.4 pp |
| Sample size | 4200 | 4180 | — |
| p-value | — | 0.018 | Significant |
:::

## Hypothesis

State the hypothesis and the primary metric before describing the results.

## Method

Describe the assignment, duration, cohorts, and guardrail metrics.

## Results

:::chart type="bar" src="./results.csv" x="variant" y="conversion_rate" title="Conversion rate by variant"
:::

:::table id="results" caption="Experiment results"
| Variant | Conversion rate | Sample size |
| --- | ---: | ---: |
| Control | 12.4% | 4200 |
| Variant A | 14.8% | 4180 |
| Variant B | 13.9% | 4230 |
:::

See [@tab:results] for the complete table.

## Interpretation

Explain what the result means, including practical significance.

## Limitations

:::limitation
The experiment ran for seven days and may not capture seasonal effects.
:::

:::risk
Guardrail metrics have not been reviewed by the on-call team yet.
:::

## Next steps

:::actions
- [ ] Confirm guardrail metrics with the on-call team
- [ ] Prepare a phased rollout plan
- [ ] Archive the experiment dataset
:::

:::decision owner="Product review"
Should Variant A move to a phased rollout?
:::
