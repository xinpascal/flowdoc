# Experiment report template

Use this template for controlled experiments and A/B tests: hypothesis, method, results (with a chart and a captioned, cross-referenced table), limitations, risks, and the rollout decision.

```sh
flowdoc init ./my-experiment --template experiment-report
flowdoc check ./my-experiment/report.md --json
flowdoc report ./my-experiment/report.md --out ./my-experiment/report.html --format html,pdf,docx --manifest
```

`results.csv` is sample chart data; replace it with your real results.
