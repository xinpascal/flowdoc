import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkInput } from '../src/check.js';
import { renderMarkdownHtml } from '../src/html.js';
import { parseDocFile } from '../src/markdown.js';
import { buildReport } from '../src/report.js';
import { inspectRawHtml, sanitizeRawHtml } from '../src/sanitize.js';

const root = mkdtempSync(join(tmpdir(), 'flowdoc-sanitize-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('raw HTML sanitization', () => {
  it('keeps safe formatting markup and removes active content', () => {
    expect(sanitizeRawHtml('<kbd>Ctrl</kbd> + <kbd>K</kbd>')).toBe('<kbd>Ctrl</kbd> + <kbd>K</kbd>');
    expect(sanitizeRawHtml('<details open><summary>More</summary>Body</details>')).toBe('<details open><summary>More</summary>Body</details>');
    expect(sanitizeRawHtml('<div align="center" style="color: red">Hi</div>')).toBe('<div align="center" style="color: red">Hi</div>');
    expect(sanitizeRawHtml('<a href="https://example.com" target="_blank">ok</a>')).toBe('<a href="https://example.com" target="_blank" rel="noopener noreferrer">ok</a>');
    expect(sanitizeRawHtml('<img src="data:image/png;base64,AA" alt="a" onerror="alert(1)">')).toBe('<img src="data:image/png;base64,AA" alt="a" />');
  });

  it('strips scripts, frames, event handlers, unsafe URLs, and unsafe styles', () => {
    const sanitized = sanitizeRawHtml('<div>Hi <script>alert(1)</script><iframe src="https://evil.example"></iframe><img src=x onerror=alert(1)><a href="jav&#x61;script:alert(1)">x</a><span style="background:url(javascript:alert(1))">y</span></div>');
    expect(sanitized).toBe('<div>Hi <img src="x" /><a>x</a><span>y</span></div>');
    expect(sanitized).not.toContain('alert(1)');
    expect(sanitized).not.toContain('onerror');
    expect(sanitizeRawHtml('<a href=" vbscript:msgbox(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeRawHtml('<a href="data:text/html,<script>alert(1)</script>">x</a>')).toBe('<a>x</a>');
    expect(sanitizeRawHtml('<div srcdoc="<script>alert(1)</script>">x</div>')).toBe('<div>x</div>');
    expect(sanitizeRawHtml('<unknown>keep text</unknown><!-- comment -->')).toBe('keep text');
  });

  it('inspects raw HTML for unsafe markup', () => {
    const issues = inspectRawHtml('<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><div style="background:url(x)">y</div>');
    expect(issues.map((issue) => issue.kind)).toEqual(expect.arrayContaining(['tag', 'attribute', 'url', 'style']));
    expect(issues.map((issue) => issue.message).join(' ')).toContain('Disallowed <script> tag');
    expect(inspectRawHtml('<kbd>Ctrl</kbd><a href="https://example.com">ok</a>')).toEqual([]);
  });

  it('sanitizes raw HTML in rendered documents unless allowRawHtml is enabled', () => {
    const doc = parseDocFile(join(root, 'doc.md'), 'Safe <kbd>K</kbd> and <script>alert(1)</script>.\n', 'doc', 'doc.html');
    const sanitized = renderMarkdownHtml(doc);
    expect(sanitized).toContain('<kbd>K</kbd>');
    expect(sanitized).not.toContain('<script>alert(1)</script>');
    const trusted = renderMarkdownHtml(doc, { allowRawHtml: true });
    expect(trusted).toContain('<script>alert(1)</script>');
  });

  it('warns in check and supports --allow-raw-html', () => {
    const file = join(root, 'unsafe.md');
    writeFileSync(file, '---\ntitle: Unsafe\n---\n\nSafe <kbd>K</kbd> and <script>alert(1)</script>.\n');
    const warned = checkInput(file);
    expect(warned.ok).toBe(true);
    expect(warned.diagnostics.some((diagnostic) => diagnostic.code === 'UNSAFE_RAW_HTML' && diagnostic.severity === 'warning')).toBe(true);
    const trusted = checkInput(file, { allowRawHtml: true });
    expect(trusted.diagnostics.some((diagnostic) => diagnostic.code === 'UNSAFE_RAW_HTML')).toBe(false);

    const safe = join(root, 'safe.md');
    writeFileSync(safe, '---\ntitle: Safe\n---\n\nPress <kbd>K</kbd>.\n');
    expect(checkInput(safe).diagnostics).toEqual([]);
  });

  it('applies report sanitization by default and allowRawHtml when requested', async () => {
    const input = join(root, 'report.md');
    writeFileSync(input, '---\ntitle: Raw HTML\n---\n\n<kbd>K</kbd> <script>alert(1)</script>\n');
    const sanitized = await buildReport({ input, out: join(root, 'out-sanitized', 'report.html') });
    const html = readFileSync(sanitized.output, 'utf8');
    expect(html).toContain('<kbd>K</kbd>');
    expect(html).not.toContain('<script>alert(1)</script>');
    const trusted = await buildReport({ input, out: join(root, 'out-trusted', 'report.html'), allowRawHtml: true });
    expect(readFileSync(trusted.output, 'utf8')).toContain('<script>alert(1)</script>');
  });

  it('omits unsafe link, image, and file-card targets while keeping their labels', () => {
    const doc = parseDocFile(
      join(root, 'urls.md'),
      '[safe](https://example.com) [bad](javascript:alert(1)) ![bad image](javascript:alert(1)) :file[bad file](javascript:alert(1))\n',
      'urls',
      'urls.html'
    );
    const html = renderMarkdownHtml(doc);
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">safe</a>');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('bad');
    expect(html).toContain('bad image');
    expect(html).toContain('bad file');
    expect(html).not.toContain('<a href="javascript');
    expect(html).not.toContain('<img src="javascript');
  });

  it('can block remote raw HTML images in offline mode', () => {
    const html = sanitizeRawHtml('<img src="https://example.com/a.png" alt="Remote"><img src="./ok.png" alt="Local">', { blockRemoteImages: true });
    expect(html).toBe('Remote<img src="./ok.png" alt="Local" />');
  });

  it('can rewrite or drop raw HTML images through imageSrc', () => {
    expect(sanitizeRawHtml('<img src="./local.png" alt="Local">', { imageSrc: () => 'data:image/png;base64,AA' })).toBe('<img src="data:image/png;base64,AA" alt="Local" />');
    expect(sanitizeRawHtml('<img src="./missing.png" alt="Missing">', { imageSrc: () => '' })).toBe('Missing');
  });
});
