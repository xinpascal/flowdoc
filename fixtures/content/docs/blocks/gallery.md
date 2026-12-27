---
title: Block gallery
description: Preview and usage for blocks in the official block registry.
order: 4
---

The block gallery shows preview-first examples for blocks in the official registry. The registry is currently a small, curated pilot set focused on simple, reusable report scenarios.

## Timeline

| Property | Value |
| --- | --- |
| Name | `timeline` |
| Version | `0.1.0` |
| Status | Pilot (`official`) |
| Targets | HTML, PDF, DOCX, slides |
| Attribute | `title` (optional string, default `Timeline`) |
| Source | `registry/index.json` |

```markdown
:::timeline title="Incident timeline"
- 09:00 — Detection: alert fired from checkout latency monitor
- 09:12 — Triage: on-call acknowledged and opened incident channel
- 09:30 — Mitigation: rollback started for the latest deploy
- 09:52 — Recovery: latency back within SLO
:::
```

### Rendered preview

:::timeline title="Incident timeline"
- 09:00 — Detection: alert fired from checkout latency monitor
- 09:12 — Triage: on-call acknowledged and opened incident channel
- 09:30 — Mitigation: rollback started for the latest deploy
- 09:52 — Recovery: latency back within SLO
:::

### Use it

List the registry, inspect the block, or copy it into a project:

```shell
flowdoc block list
flowdoc block show timeline
flowdoc block add timeline --out ./blocks/timeline
flowdoc report ./blocks/timeline/example.md --out ./timeline-example.html --plugin ./blocks/timeline/block.mjs
```

`flowdoc block add` copies the plugin source, README, and example into the target directory so the block can be customized and versioned with the project. Plugin modules are trusted local JavaScript; only load blocks you have reviewed.

For project docs builds, list copied plugins in `docs.config.json`:

```json
{
  "plugins": ["./blocks/timeline/block.mjs"]
}
```

## Design notes

- HTML/PDF/slides render a themed vertical timeline using CSS custom properties.
- DOCX falls back to the block label plus the original Markdown list.
- The pilot validates the **Block → Plugin → static registry → copy-in** flow before expanding the official Block Kit.

## Related

- [Blocks overview](./overview.md)
- [Block SDK and plugins](./sdk.md)
- [Solution packs](./solution-packs.md)
- [Report blocks reference](./report-blocks.md)
