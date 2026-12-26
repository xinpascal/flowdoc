import { describe, expect, it } from 'vitest';
import { collectHeadings, parseDocFile, parseMarkdown, slugify, splitFrontmatter } from '../src/markdown.js';

describe('markdown parsing', () => {
  it('reads front matter and leaves the body', () => {
    const { data, body } = splitFrontmatter('---\ntitle: Guide\ndescription: Hello\norder: 3\n---\n# Body\n');
    expect(data).toEqual({ title: 'Guide', description: 'Hello', order: 3 });
    expect(body).toBe('# Body\n');
  });

  it('treats missing front matter as absent', () => {
    expect(splitFrontmatter('# Title').data).toEqual({});
  });

  it('creates stable unique heading slugs', () => {
    const root = parseMarkdown('## Options\n## Options\n## 中文 标题\n');
    const { headings } = collectHeadings(root);
    expect(headings.map((heading) => heading.id)).toEqual(['options', 'options-2', '中文-标题']);
    expect(slugify('Hello, World!')).toBe('hello-world');
  });

  it('parses inline and display LaTeX math', () => {
    const root = parseMarkdown('Inline $x^2$ and block:\n\n$$\n\\frac{1}{2}\n$$\n');
    const types = root.children.map((child) => child.type);
    expect(types).toContain('paragraph');
    expect(types).toContain('math');
    const paragraph = root.children[0] as { children: { type: string }[] };
    expect(paragraph.children.some((child) => child.type === 'inlineMath')).toBe(true);
  });

  it('falls back to the first h1 or filename when title is missing', () => {
    expect(parseDocFile('a.md', '# First Heading\n\nText', 'a', 'a.html').title).toBe('First Heading');
    const fallback = parseDocFile('guide/getting-started.md', 'Text', 'guide/getting-started', 'guide/getting-started.html');
    expect(fallback.title).toBe('getting started');
    expect(fallback.description).toBe('');
    expect(fallback.order).toBe(1000);
  });
});
