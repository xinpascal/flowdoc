---
title: Custom block plugins
description: Extend flowdoc with custom :::kind blocks using the Block SDK and --plugin loader.
order: 3
---

Custom block plugins let a team add `:::kind` containers without changing flowdoc core. They are loaded from local JavaScript modules with `--plugin` on `build`, `report`, `slides`, `serve`, `check`, and `mcp`.

## Plugin module

```js
// plugins/callout.mjs
export default [
  {
    name: 'callout',
    label: 'Callout',
    renderHtml({ attrs, childrenHtml, escapeHtml }) {
      return `<aside class="callout callout-${escapeHtml(attrs.tone ?? 'info')}">` +
        `<strong>${escapeHtml(attrs.title ?? 'Callout')}</strong>${childrenHtml}</aside>`;
    },
  },
];
```

```markdown
:::callout tone="warn" title="Heads up"
Markdown **inside** the block is rendered normally.
:::
```

```shell
flowdoc report ./report.md --out ./report.html --plugin ./plugins/callout.mjs
flowdoc check ./report.md --plugin ./plugins/callout.mjs --json
```

## Block SDK contract

| Plugin API / behavior | Description |
| --- | --- |
| `name` | Container name, e.g. `callout` for `:::callout`; unique, must not conflict with built-ins |
| `label` | Optional fallback label/heading used in DOCX |
| `renderHtml(ctx)` | Returns trusted HTML for HTML/PDF/slides; receives `attrs`, `childrenHtml`, `doc`, `escapeHtml` |
| `Markdown body` | Parsed normally, so links are checked and figures/xrefs/sources still work inside |
| `DOCX fallback` | Renders `label` or `attrs.title` followed by the block body |
| Opening attributes | `key="value"` pairs are parsed into `attrs`; a bare title becomes `attrs.title` |
| Missing plugin at render time | Falls back to rendering the block children inside a `plugin-block` wrapper |

## Loading and safety

| Topic | Rule |
| --- | --- |
| Module export | Default export (or `plugins` / `blocks` named export) may be one plugin or an array of plugins |
| Validation | Invalid names, built-in name conflicts, missing `renderHtml`, or malformed exports fail loudly |
| Trust | Plugin modules are trusted local JavaScript; only load plugins you reviewed |
| Escaping | Use `escapeHtml` for attribute and text interpolation; rendered plugin HTML is not sanitized |
| Repeated flags | `--plugin` is repeatable; modules are loaded once at process start |

## What a full block package should include

For reusable blocks shared across teams, keep the plugin together with:

- a manifest or README describing `name`, version, attributes, and compatibility;
- example Markdown and expected HTML/PDF/DOCX rendering;
- theme-aware CSS or inline styles using flowdoc theme variables;
- tests for parameter validation and fallback behavior;
- clear notes on whether the block requires scripts or only static HTML.

## Related

- [Blocks overview](./overview.md)
- [Report blocks reference](./report-blocks.md)
- [Agent reporting](../agents/agent-reporting.md)
