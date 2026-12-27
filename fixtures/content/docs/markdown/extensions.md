---
title: Markdown extensions
description: Non-standard Markdown extensions supported by flowdoc.
order: 5
---

This page documents the non-standard Markdown extensions supported by flowdoc. Each section shows the rendered result followed by its **Markdown** source.

## Badges

Inline badges can be placed in text or headings: :badge[new]

```markdown title="Markdown"
Inline badges can be placed in text or headings: :badge[new]
```

## File cards

Render a downloadable file card with a type logo, filename, and automatically detected file size:

:file[docs.pdf](../docs.pdf)

:file[docs.docx](../docs.docx)

```markdown title="Markdown"
:file[docs.pdf](../docs.pdf)

:file[docs.docx](../docs.docx)
```

Pass an explicit size with `:file[handbook.pdf](./files/handbook.pdf){size="1.9 MB"}` when the file is not in the build output.

## Table of contents

Place `[TOC]` on its own line to render a table of contents for the current document.

[TOC]

```markdown title="Markdown"
[TOC]
```

## Heading attributes

### Custom anchor {#custom-heading-anchor}

This heading uses a custom anchor ID with `{#custom-heading-anchor}`.

```markdown title="Markdown"
### Custom anchor {#custom-heading-anchor}

This heading uses a custom anchor ID with `{#custom-heading-anchor}`.
```

## Admonitions

:::note
Useful information that readers should know.
:::

```markdown title="Markdown"
:::note
Useful information that readers should know.
:::
```

:::tip
A helpful hint for getting things done faster.
:::

```markdown title="Markdown"
:::tip
A helpful hint for getting things done faster.
:::
```

:::warning
Pay attention before running this command.
:::

```markdown title="Markdown"
:::warning
Pay attention before running this command.
:::
```

:::important Custom title
Important details with **inline formatting**.
:::

```markdown title="Markdown"
:::important Custom title
Important details with **inline formatting**.
:::
```

:::caution
Be careful with destructive operations.
:::

```markdown title="Markdown"
:::caution
Be careful with destructive operations.
:::
```

## Tabs

:::tabs
=== npm
```shell
npm install flowdoc
```

=== pnpm
```shell
pnpm add flowdoc
```

=== yarn
```shell
yarn add flowdoc
```
:::

````markdown title="Markdown"
:::tabs
=== npm
```shell
npm install flowdoc
```

=== pnpm
```shell
pnpm add flowdoc
```

=== yarn
```shell
yarn add flowdoc
```
:::
````

## Gallery

Image-link cards for overview pages and scenario galleries:

:::gallery
- [![Simple web app loop](../images/scenarios/simple-web-app-loop.svg)](../agents/simple-web-app-loop.md)
  Feature report and review gate in a small web app loop.
- [![AI-native SDLC](../images/scenarios/ai-native-sdlc.svg)](../agents/ai-native-sdlc.md)
  Stage reports and approval gates across a software lifecycle.
- [![Chip and hardware development](../images/scenarios/chip-development.svg)](../agents/ai-native-scenarios.md#chip-development)
  Verification summaries and sign-off evidence for hardware flows.
:::

````markdown title="Markdown"
:::gallery
- [![Simple web app loop](../images/scenarios/simple-web-app-loop.svg)](../agents/simple-web-app-loop.md)
  Feature report and review gate in a small web app loop.
- [![AI-native SDLC](../images/scenarios/ai-native-sdlc.svg)](../agents/ai-native-sdlc.md)
  Stage reports and approval gates across a software lifecycle.
:::
````

Each list item uses its linked image as the thumbnail; the image alt text becomes the card title and the remaining item text becomes the description.

## Code block titles and line highlighting

Add a title and highlight lines with the code fence info string:

```ts title="example.ts" {2,3-4}
interface User {
  id: number;
  name: string;
}

export function greet(user: User): string {
  return `Hello, ${user.name}!`;
}
```

````markdown title="Markdown"
```ts title="example.ts" {2,3-4}
interface User {
  id: number;
  name: string;
}

export function greet(user: User): string {
  return `Hello, ${user.name}!`;
}
```
````

## Highlighting changes

Deleted: {--deleted--}

```markdown title="Markdown"
Deleted: {--deleted--}
```

Added: {++added++}

```markdown title="Markdown"
Added: {++added++}
```

Replaced: {~~one~>a single~~}

```markdown title="Markdown"
Replaced: {~~one~>a single~~}
```

Highlighted: {==Highlighting==}

```markdown title="Markdown"
Highlighted: {==Highlighting==}
```

## Subscript&superscript

Subscript: H~2~O.

```markdown title="Markdown"
Subscript: H~2~O.
```

Superscript: A^T^A.

```markdown title="Markdown"
Superscript: A^T^A.
```
