import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-xrefs-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const source = `---
title: Xref Report
---

:::figure id="arch" caption="System architecture"
![Architecture](./arch.svg)
:::

:::table id="costs" caption="Cost comparison"
| Option | Cost |
| --- | ---: |
| A | 100 |
:::

:::figure caption="Auto figure"
![Auto](./arch.svg)
:::

See [@fig:arch], [@tab:costs], [@table:costs], and [@fig:2].
`;

function render(markdown: string): string {
  const doc = parseDocFile(join(root, 'report.md'), markdown, 'report', 'report.html');
  return renderMarkdownHtml(doc);
}

describe('figure and table numbering', () => {
  it('numbers captioned figures and tables and resolves cross-references', () => {
    const html = render(source);
    expect(html).toContain('<figure class="report-figure" id="fig-arch">');
    expect(html).toContain('<figcaption>Figure 1: System architecture</figcaption>');
    expect(html).toContain('<figure class="report-table-figure" id="tab-costs">');
    expect(html).toContain('<figcaption>Table 1: Cost comparison</figcaption>');
    expect(html).toContain('<figure class="report-figure" id="fig-2">');
    expect(html).toContain('<figcaption>Figure 2: Auto figure</figcaption>');
    expect(html).toContain('<a class="xref" href="#fig-arch">Figure 1</a>');
    expect(html).toContain('<a class="xref" href="#tab-costs">Table 1</a>');
    expect(html).toContain('<a class="xref" href="#fig-2">Figure 2</a>');
  });

  it('supports figure src shorthand and falls back to literal text for missing targets', () => {
    const html = render(':::figure id="pic" caption="Picture" src="./pic.png" alt="A picture"\n:::\n\nSee [@fig:pic] and [@tab:missing].\n');
    expect(html).toContain('<img src="./pic.png" alt="A picture" />');
    expect(html).toContain('<a class="xref" href="#fig-pic">Figure 1</a>');
    expect(html).toContain('[@tab:missing]');
  });

  it('reports broken references, duplicate ids, and missing figure assets', () => {
    const input = join(root, 'bad.md');
    writeFileSync(
      input,
      `---
title: Bad
---

:::figure id="dup" caption="One" src="./missing.png"
:::

:::figure id="dup" caption="Two"
![Ok](./ok.svg)
:::

See [@fig:dup] and [@tab:nope].
`
    );
    writeFileSync(join(root, 'ok.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    const result = checkInput(input);
    const codes = result.diagnostics.map((diagnostic) => diagnostic.code);
    expect(codes).toContain('BROKEN_XREF');
    expect(codes).toContain('DUPLICATE_XREF');
    expect(codes).toContain('MISSING_IMAGE');
    expect(result.diagnostics.find((diagnostic) => diagnostic.code === 'BROKEN_XREF')?.message).toContain('[@tab:nope]');
    expect(result.ok).toBe(false);
  });

  it('passes a report with valid references', () => {
    const input = join(root, 'good.md');
    writeFileSync(input, source);
    writeFileSync(join(root, 'arch.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    const result = checkInput(input);
    expect(result.diagnostics).toEqual([]);
    expect(result.ok).toBe(true);
  });
});
