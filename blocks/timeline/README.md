# Timeline block

Official pilot block for chronological milestones and incident timelines.

## Usage

```markdown
:::timeline title="Incident timeline"
- 09:00 — Detection: alert fired
- 09:12 — Triage: on-call acknowledged
- 09:30 — Mitigation: rollback started
:::
```

Each list item may start with a time or date followed by `—`, `-`, `:`, `|`, or `–` and a description. Items without a leading time render as plain timeline entries.

## Attributes

| Attribute | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | string | no | Timeline heading; defaults to `Timeline` |

## Output targets

- **HTML / PDF**: themed vertical timeline using CSS custom properties.
- **Slides**: same HTML timeline inside a slide.
- **DOCX**: fallback renders the `Timeline` label plus the list content.

## Copy-in loading

Copy this directory into a project and load `block.mjs` with `--plugin`:

```shell
flowdoc block add timeline --out ./blocks/timeline
flowdoc report ./report.md --out ./report.html --plugin ./blocks/timeline/block.mjs
```
