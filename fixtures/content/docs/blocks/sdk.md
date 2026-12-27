---
title: Block SDK and plugins
description: Extend flowdoc with custom :::kind blocks using the plugin mechanism and Block SDK contract.
order: 3
---

**Block** and **plugin** are different layers: a block is a semantic content unit in Markdown, while a plugin is the JavaScript package that registers custom blocks. This page covers the current plugin mechanism and the direction of the Block SDK.

## Current plugin module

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

## Current block contract

| Plugin API / behavior | Description |
| --- | --- |
| `name` | Block container name, e.g. `callout` for `:::callout`; unique, must not conflict with built-ins |
| `label` | Optional fallback label/heading used in DOCX |
| `renderHtml(ctx)` | Returns trusted HTML for HTML/PDF/slides; receives `attrs`, `childrenHtml`, `children`, `plainText`, `doc`, `escapeHtml` |
| Markdown body | Parsed normally, so links are checked and figures/xrefs/sources still work inside |
| DOCX fallback | Renders `label` or `attrs.title` followed by the block body |
| Opening attributes | `key="value"` pairs are parsed into `attrs`; a bare title becomes `attrs.title` |
| Missing plugin at render time | Falls back to rendering the block children inside a `plugin-block` wrapper |

## Loading and safety

| Topic | Rule |
| --- | --- |
| Module export | Default export (or `plugins` / `blocks` named export) may be one plugin or an array of plugins |
| Validation | Invalid block names, built-in name conflicts, missing `renderHtml`, or malformed exports fail loudly |
| Trust | Plugin modules are trusted local JavaScript; only load plugins you reviewed |
| Escaping | Use `escapeHtml` for attribute and text interpolation; rendered plugin HTML is not sanitized |
| Repeated flags | `--plugin` is repeatable; modules are loaded once at process start |
| Targets | Plugins are available to `build`, `report`, `slides`, `serve`, `check`, and `mcp` |

## Block SDK direction

| Capability | Status | Notes |
| --- | --- | --- |
| One plugin exporting multiple blocks | Available | Export an array of block definitions |
| Block attributes (`key="value"`, title shorthand) | Available | Parsed from the opening `:::` line |
| Manifest / version / compatibility metadata | Pilot | `registry/index.json` describes official pilot blocks; schema will evolve |
| Attribute schema + `flowdoc check` validation | Planned | Catch invalid attrs with clear diagnostics |
| SDK helpers (`defineBlock` / `definePlugin`) | Planned | Thin wrappers over the current plugin contract |
| Explicit `renderDocx` / renderer targets | Planned | Current fallback renders label/title plus children |
| Block preview and test helpers | Pilot | Gallery page shows previews; automated preview helpers planned |

The current plugin contract stays compatible as SDK helpers are introduced. The official `timeline` pilot block in `blocks/timeline/` demonstrates the current context API and registry metadata.

## What a reusable block package should include

For blocks shared across teams, keep the plugin together with:

- a manifest or README describing `name`, version, attributes, and flowdoc compatibility;
- example Markdown and expected HTML/PDF/DOCX rendering;
- theme-aware CSS or inline styles using flowdoc theme variables;
- tests for parameter validation and fallback behavior;
- notes on whether the block requires scripts or only static HTML;
- clear documentation of its semantic purpose and when to use it.

## Related

- [Blocks overview](./overview.md)
- [Block gallery](./gallery.md)
- [Report blocks reference](./report-blocks.md)
- [Solution packs](./solution-packs.md)
- [Agent reporting](../agents/agent-reporting.md)
