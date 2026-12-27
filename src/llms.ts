import { readFileSync } from 'node:fs';
import { splitFrontmatter, headingLabel } from './markdown.js';
import type { SiteModel } from './types.js';

export function renderLlmsTxt(site: SiteModel): string {
  const lines = [`# ${site.title}`, ''];
  const summary = site.home?.description || site.docs.find((doc) => doc.description)?.description;
  if (summary) lines.push(`> ${summary}`, '');
  lines.push('## Docs', '');
  for (const doc of site.docs) {
    lines.push(`- [${doc.title}](./${doc.outFile})${doc.description ? `: ${doc.description}` : ''}`);
    for (const heading of doc.headings.filter((item) => item.depth === 2)) {
      lines.push(`  - [${headingLabel(heading)}](./${doc.outFile}#${heading.id})`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function renderLlmsFullTxt(site: SiteModel): string {
  const sections = site.docs.map((doc) => {
    let body = '';
    try {
      body = splitFrontmatter(readFileSync(doc.sourcePath, 'utf8')).body.trim();
    } catch {
      body = '';
    }
    const lines = [`# ${doc.title}`];
    if (doc.description) lines.push('', `> ${doc.description}`);
    if (body) lines.push('', body);
    return lines.join('\n');
  });
  return `${sections.join('\n\n---\n\n')}\n`;
}
