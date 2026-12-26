---
title: Markdown syntax
description: A tour of the Markdown, code, table, image, and LaTeX features supported by docs-cli.
order: 4
---

This page is a comprehensive Markdown example. It exercises headings, inline formatting, links, images, lists, tables, block quotes, code blocks, and LaTeX math.

Sections marked with the :badge[ext] badge use non-standard Markdown extensions implemented by docs-cli. The table of contents below uses the **[TOC] extension**.

[TOC]

## Text formatting

You can write **bold**, *italic*, ***bold italic***, ~~strikethrough~~, and `inline code`.
Use a backslash to escape syntax: \*not italic\*.
This sentence has a hard line break at the end.  
It continues on the next line.

Inline math is typeset with LaTeX: $E = mc^2$ and $\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$.

## Highlighting changes :badge[ext]

CriticMarkup-style inline changes: {--deleted--}, {++added++}, {~~one~>a single~~}, and {==Highlighting==}.

## Subscript and superscript :badge[ext]

Subscript: H~2~O. Superscript: A^T^A.

## Links

- [External link — Pele on GitHub](https://github.com/obsidianmd/pele)
- [Internal link to the API page](./api.md)
- [Anchor link on this page](#tables)
- Autolink: <https://mermaid.js.org>

## Heading attributes :badge[ext]

### Custom anchor {#custom-heading-anchor}

This heading uses a custom anchor ID with `{#custom-heading-anchor}`.

## Lists

Unordered list:

- First item
- Second item
  - Nested item
  - Another nested item
- Third item

Ordered list:

1. Write the Markdown source
2. Run `docs-cli build`
3. Open the generated website, PDF, or DOCX

Task list:

- [x] Markdown parsing
- [x] Mermaid diagrams via Pele
- [ ] Your next feature

## Block quotes

> Good documentation is easy to scan.
>
> Quotes can contain **inline formatting** and `code`.

## Admonitions :badge[ext]

GitHub-style alerts:

> [!NOTE]
> Useful information that readers should know.

> [!TIP]
> A helpful hint for getting things done faster.

> [!WARNING]
> Pay attention before running this command.

Container-style admonitions also support custom titles:

:::important Custom title
Important details with **inline formatting**.
:::

:::caution
Be careful with destructive operations.
:::

## Tabs :badge[ext]

:::tabs
=== npm
```shell
npm install docs-cli
```

=== pnpm
```shell
pnpm add docs-cli
```

=== yarn
```shell
yarn add docs-cli
```
:::

## Tables

The following table shows alignment and inline formatting.

| Feature | Syntax | Status |
| :--- | :---: | ---: |
| Bold | `**text**` | Ready |
| Link | `[label](url)` | Ready |
| Strikethrough | `~~text~~` | Ready |
| Math | `$E = mc^2$` | Ready |

## Images

![Markdown and Pele sample banner](./images/markdown-sample.svg)

## Code blocks :badge[ext]

TypeScript:

```ts title="example.ts" {2,3-4}
interface User {
  id: number;
  name: string;
}

export function greet(user: User): string {
  return `Hello, ${user.name}!`;
}
```

Shell:

```shell
docs-cli build ./content --out ./dist --format web,pdf,docx
```

CSS:

```css
:root {
  --brand: #205ea6;
  --radius: 8px;
}
```

XML:

```xml
<svg viewBox="0 0 120 40" role="img">
  <rect width="120" height="40" rx="8" fill="#205ea6" />
</svg>
```

Plain text (no language):

```text
Line one
Line two
```

## LaTeX math

Inline math: $a^2 + b^2 = c^2$.

Display math:

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

A matrix:

$$
A = \begin{pmatrix}
1 & 2 \\
3 & 4
\end{pmatrix}
$$

## Inline HTML

Some inline HTML is supported as well: <kbd>Ctrl</kbd> + <kbd>K</kbd>.

---

## Footnotes and rules

A horizontal rule separates the section above; everything above is a single Markdown document rendered into HTML, PDF, and DOCX.
