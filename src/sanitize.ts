export interface RawHtmlIssue {
  kind: 'tag' | 'attribute' | 'url' | 'style';
  message: string;
}

interface TagToken {
  type: 'tag';
  name: string;
  closing: boolean;
  selfClosing: boolean;
  attrs: string;
}

type Token =
  | { type: 'text'; value: string }
  | { type: 'drop' }
  | TagToken;

const ALLOWED_TAGS = new Set([
  'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'caption', 'center', 'cite', 'code', 'col', 'colgroup',
  'dd', 'del', 'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5',
  'h6', 'header', 'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark', 'nav', 'ol', 'p', 'pre', 'q', 's', 'samp',
  'section', 'small', 'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead',
  'time', 'tr', 'u', 'ul', 'var', 'wbr',
]);

const VOID_TAGS = new Set(['br', 'col', 'hr', 'img', 'wbr']);

const DANGEROUS_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'textarea', 'title',
  'xmp', 'plaintext', 'noembed', 'noframes', 'frame', 'frameset', 'applet', 'base', 'link', 'meta',
]);

const GLOBAL_ATTRS = new Set(['class', 'id', 'title', 'lang', 'dir', 'align', 'width', 'height', 'style', 'role']);
const TAG_ATTRS: Record<string, string[]> = {
  a: ['href', 'target', 'rel', 'name'],
  img: ['src', 'alt', 'loading', 'decoding'],
  details: ['open'],
  ol: ['start', 'type', 'reversed'],
  li: ['value'],
  td: ['colspan', 'rowspan', 'headers', 'valign'],
  th: ['colspan', 'rowspan', 'headers', 'valign', 'scope', 'abbr'],
  table: ['border', 'cellpadding', 'cellspacing', 'summary'],
  col: ['span'],
  colgroup: ['span'],
  blockquote: ['cite'],
  q: ['cite'],
  del: ['cite', 'datetime'],
  ins: ['cite', 'datetime'],
  time: ['datetime'],
};

const BOOLEAN_ATTRS = new Set(['open', 'reversed']);
const URL_ATTRS: Record<string, 'link' | 'image'> = {
  href: 'link',
  src: 'image',
  cite: 'link',
};

const NUMERIC_ATTRS = new Set(['width', 'height', 'colspan', 'rowspan', 'span', 'start', 'border', 'cellpadding', 'cellspacing', 'value']);
const ENUM_ATTRS: Record<string, RegExp> = {
  align: /^(?:left|right|center|justify|top|middle|bottom)$/i,
  valign: /^(?:top|middle|bottom|baseline)$/i,
  dir: /^(?:ltr|rtl|auto)$/i,
  scope: /^(?:row|col|rowgroup|colgroup)$/i,
  loading: /^(?:lazy|eager)$/i,
  decoding: /^(?:async|sync|auto)$/i,
  type: /^[1aAiI]$/,
};
const DANGEROUS_STYLE = /expression\s*\(|javascript\s*:|vbscript\s*:|url\s*\(|@import|behavior\s*:|-moz-binding\s*:/i;
const SAFE_REL_TOKENS = new Set(['noopener', 'noreferrer', 'nofollow', 'external']);

function tokenizeHtml(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let textStart = 0;
  const flushText = (end: number): void => {
    if (end > textStart) tokens.push({ type: 'text', value: input.slice(textStart, end) });
  };
  while (i < input.length) {
    const lt = input.indexOf('<', i);
    if (lt === -1) break;
    if (input.startsWith('<!--', lt)) {
      const end = input.indexOf('-->', lt + 4);
      flushText(lt);
      tokens.push({ type: 'drop' });
      i = end === -1 ? input.length : end + 3;
      textStart = i;
      continue;
    }
    if (input.startsWith('<![CDATA[', lt)) {
      const end = input.indexOf(']]>', lt + 9);
      flushText(lt);
      tokens.push({ type: 'drop' });
      i = end === -1 ? input.length : end + 3;
      textStart = i;
      continue;
    }
    if (input.startsWith('<!', lt) || input.startsWith('<?', lt)) {
      const end = input.indexOf('>', lt + 2);
      flushText(lt);
      tokens.push({ type: 'drop' });
      i = end === -1 ? input.length : end + 1;
      textStart = i;
      continue;
    }
    const match = /^<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)/.exec(input.slice(lt));
    if (!match) {
      i = lt + 1;
      continue;
    }
    let quote = '';
    let end = -1;
    for (let j = lt + match[0].length; j < input.length; j++) {
      const ch = input[j];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        end = j;
        break;
      }
    }
    if (end === -1) {
      i = lt + 1;
      continue;
    }
    flushText(lt);
    const closing = match[1] === '/';
    const name = match[2].toLowerCase();
    let attrs = input.slice(lt + match[0].length, end);
    const selfClosing = /\/\s*$/.test(attrs);
    if (selfClosing) attrs = attrs.replace(/\/\s*$/, '');
    tokens.push({ type: 'tag', name, closing, selfClosing, attrs });
    i = end + 1;
    textStart = i;
  }
  flushText(input.length);
  return tokens;
}

function parseAttrs(source: string): Array<{ name: string; value: string | null }> {
  const attrs: Array<{ name: string; value: string | null }> = [];
  let i = 0;
  while (i < source.length) {
    while (i < source.length && /[\s/]/.test(source[i])) i++;
    if (i >= source.length) break;
    const nameMatch = /^[^\s=/>]+/.exec(source.slice(i));
    if (!nameMatch) {
      i++;
      continue;
    }
    const name = nameMatch[0].toLowerCase();
    i += nameMatch[0].length;
    while (i < source.length && /\s/.test(source[i])) i++;
    if (source[i] !== '=') {
      attrs.push({ name, value: null });
      continue;
    }
    i++;
    while (i < source.length && /\s/.test(source[i])) i++;
    const ch = source[i];
    if (ch === '"' || ch === "'") {
      const end = source.indexOf(ch, i + 1);
      if (end === -1) {
        attrs.push({ name, value: source.slice(i + 1) });
        break;
      }
      attrs.push({ name, value: source.slice(i + 1, end) });
      i = end + 1;
    } else {
      const valueMatch = /^[^\s>]+/.exec(source.slice(i));
      if (!valueMatch) {
        attrs.push({ name, value: '' });
        continue;
      }
      attrs.push({ name, value: valueMatch[0] });
      i += valueMatch[0].length;
    }
  }
  return attrs;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&(colon|tab|newline|amp|lt|gt|quot|apos|nbsp);/gi, (_, name: string) => {
      const map: Record<string, string> = {
        colon: ':', tab: '\t', newline: '\n', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
      };
      return map[name.toLowerCase()] ?? '';
    });
}

function safeUrl(raw: string, kind: 'link' | 'image'): string | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  const checked = decodeEntities(value).replace(/[\u0000- \u007f]+/g, '').toLowerCase();
  if (!checked) return undefined;
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(checked);
  if (!scheme) return value;
  const name = scheme[1];
  if (!['http', 'https', 'mailto', 'tel'].includes(name)) {
    if (kind === 'image' && name === 'data' && /^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/.test(checked)) return value;
    return undefined;
  }
  if (kind === 'image' && !['http', 'https'].includes(name)) return undefined;
  return value;
}

export function isRemoteUrl(raw: string): boolean {
  const checked = decodeEntities(raw).replace(/[\u0000- \u007f]+/g, '').toLowerCase();
  return /^(?:https?:)?\/\//.test(checked);
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(value: string): string {
  return value
    .replace(/&(?!(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);)/gi, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function allowedAttrsFor(tag: string): Set<string> {
  return new Set([...GLOBAL_ATTRS, ...(TAG_ATTRS[tag] ?? [])]);
}

function sanitizeAttrValue(tag: string, attr: { name: string; value: string | null }): string | null {
  const { name, value } = attr;
  if (value === null) return BOOLEAN_ATTRS.has(name) ? name : null;
  if (BOOLEAN_ATTRS.has(name)) return name;
  let result = value;
  const urlKind = URL_ATTRS[name];
  if (urlKind && (name !== 'src' || tag === 'img')) {
    const safe = safeUrl(value, urlKind);
    if (safe === undefined) return null;
    result = safe;
  } else if (name === 'src' || name === 'href' || name === 'cite') {
    return null;
  }
  if (name === 'style') {
    if (DANGEROUS_STYLE.test(value)) return null;
  } else if (name === 'target') {
    if (value !== '_blank') return null;
  } else if (name === 'rel') {
    const tokens = value.split(/\s+/).map((item) => item.toLowerCase()).filter((item) => SAFE_REL_TOKENS.has(item));
    if (tokens.length === 0) return null;
    result = tokens.join(' ');
  } else if (NUMERIC_ATTRS.has(name)) {
    if (!/^\d+(?:\.\d+)?(?:%|px|em|rem)?$/i.test(value.trim())) return null;
    result = value.trim();
  } else if (ENUM_ATTRS[name]) {
    if (!ENUM_ATTRS[name].test(value.trim())) return null;
    result = value.trim();
  } else if (name === 'lang') {
    if (!/^[a-zA-Z]{1,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(value.trim())) return null;
    result = value.trim();
  }
  return `${name}="${escapeAttr(result)}"`;
}

function renderOpenTag(token: TagToken): string {
  const allowed = allowedAttrsFor(token.name);
  const seen = new Set<string>();
  const attrs: string[] = [];
  let hasBlankTarget = false;
  let hasNoopener = false;
  let hasNoreferrer = false;
  for (const attr of parseAttrs(token.attrs)) {
    if (attr.name.startsWith('on') || !allowed.has(attr.name) || seen.has(attr.name)) continue;
    seen.add(attr.name);
    const rendered = sanitizeAttrValue(token.name, attr);
    if (!rendered) continue;
    if (attr.name === 'target') hasBlankTarget = true;
    if (attr.name === 'rel') {
      hasNoopener = /noopener/.test(rendered);
      hasNoreferrer = /noreferrer/.test(rendered);
    }
    attrs.push(rendered);
  }
  if (hasBlankTarget) {
    const relIndex = attrs.findIndex((item) => item.startsWith('rel='));
    const relTokens = new Set<string>();
    if (relIndex !== -1) {
      for (const item of attrs[relIndex].slice(5, -1).split(/\s+/)) if (item) relTokens.add(item);
      attrs.splice(relIndex, 1);
    }
    if (!hasNoopener) relTokens.add('noopener');
    if (!hasNoreferrer) relTokens.add('noreferrer');
    attrs.push(`rel="${escapeAttr([...relTokens].join(' '))}"`);
  }
  const attrText = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  if (VOID_TAGS.has(token.name)) return `<${token.name}${attrText} />`;
  if (token.selfClosing) return `<${token.name}${attrText}></${token.name}>`;
  return `<${token.name}${attrText}>`;
}

export interface SanitizeRawHtmlOptions {
  blockRemoteImages?: boolean;
  imageSrc?: (url: string) => string;
}

export function sanitizeRawHtml(html: string, options: SanitizeRawHtmlOptions = {}): string {
  const tokens = tokenizeHtml(html);
  const out: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (token.type === 'text') {
      out.push(token.value.replace(/</g, '&lt;'));
      i++;
      continue;
    }
    if (token.type === 'drop') {
      i++;
      continue;
    }
    if (token.name === 'img' && !token.closing) {
      const attrs = parseAttrs(token.attrs);
      const srcAttr = attrs.find((attr) => attr.name === 'src');
      const src = srcAttr?.value ?? '';
      const alt = attrs.find((attr) => attr.name === 'alt')?.value ?? '';
      if (options.blockRemoteImages && isRemoteUrl(src)) {
        if (alt) out.push(escapeHtmlText(alt));
        i++;
        continue;
      }
      if (options.imageSrc && srcAttr && srcAttr.value !== null) {
        const mapped = options.imageSrc(srcAttr.value);
        if (mapped === '') {
          if (alt) out.push(escapeHtmlText(alt));
          i++;
          continue;
        }
        if (mapped !== srcAttr.value) {
          srcAttr.value = mapped;
          token.attrs = attrs.map((attr) => (attr.value === null ? attr.name : `${attr.name}="${escapeAttr(attr.value)}"`)).join(' ');
        }
      }
    }
    if (DANGEROUS_TAGS.has(token.name)) {
      if (!token.closing && !token.selfClosing && !VOID_TAGS.has(token.name)) {
        let depth = 1;
        let j = i + 1;
        while (j < tokens.length) {
          const next = tokens[j];
          if (next.type === 'tag' && next.name === token.name) {
            if (next.closing) depth--;
            else if (!next.selfClosing) depth++;
            if (depth === 0) {
              j++;
              break;
            }
          }
          j++;
        }
        i = j;
      } else {
        i++;
      }
      continue;
    }
    if (!ALLOWED_TAGS.has(token.name)) {
      i++;
      continue;
    }
    if (token.closing) {
      if (!VOID_TAGS.has(token.name)) out.push(`</${token.name}>`);
    } else {
      out.push(renderOpenTag(token));
    }
    i++;
  }
  return out.join('');
}

export function inspectRawHtml(html: string): RawHtmlIssue[] {
  const issues: RawHtmlIssue[] = [];
  const seen = new Set<string>();
  const add = (kind: RawHtmlIssue['kind'], message: string): void => {
    const key = `${kind}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    issues.push({ kind, message });
  };
  for (const token of tokenizeHtml(html)) {
    if (token.type !== 'tag') continue;
    if (token.closing) continue;
    if (DANGEROUS_TAGS.has(token.name)) {
      add('tag', `Disallowed <${token.name}> tag`);
      continue;
    }
    const allowed = allowedAttrsFor(token.name);
    for (const attr of parseAttrs(token.attrs)) {
      if (attr.name.startsWith('on')) {
        add('attribute', `Event handler attribute "${attr.name}" on <${token.name}>`);
        continue;
      }
      if (!allowed.has(attr.name)) {
        if (attr.name === 'srcdoc' || attr.name === 'formaction' || attr.name === 'xlink:href') add('attribute', `Unsafe attribute "${attr.name}" on <${token.name}>`);
        continue;
      }
      if (attr.value === null) continue;
      const urlKind = URL_ATTRS[attr.name];
      if (urlKind && (attr.name !== 'src' || token.name === 'img')) {
        if (safeUrl(attr.value, urlKind) === undefined) add('url', `Unsafe URL in <${token.name} ${attr.name}>`);
      } else if (attr.name === 'src' || attr.name === 'href' || attr.name === 'cite') {
        add('url', `Unsafe URL in <${token.name} ${attr.name}>`);
      }
      if (attr.name === 'style' && DANGEROUS_STYLE.test(attr.value)) add('style', `Unsafe style attribute on <${token.name}>`);
    }
  }
  return issues;
}

export function isSafeLinkUrl(raw: string): boolean {
  return safeUrl(raw, 'link') !== undefined;
}

export function isSafeImageUrl(raw: string): boolean {
  return safeUrl(raw, 'image') !== undefined;
}
