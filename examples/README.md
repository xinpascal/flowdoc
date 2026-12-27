# Flowdoc agent loop examples

Runnable pilot reports referenced by the documentation's **Examples and workflows** section:

- `simple-web-app-loop/report.md` — feature report for a small web app change
- `flowdoc-self-loop/report.md` — feature report for maintaining flowdoc itself

Validate and render any sample:

```sh
flowdoc check examples/simple-web-app-loop/report.md --strict --json
flowdoc report examples/simple-web-app-loop/report.md --out /tmp/simple-web-report --format html,pdf,docx --manifest
```
