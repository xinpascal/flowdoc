import temml from 'temml';

export function mathHtml(tex: string, display: boolean): string {
  try {
    const mathml = temml.renderToString(tex, { displayMode: display, throwOnError: false });
    return `<span class="math ${display ? 'math-display' : 'math-inline'}">${mathml}</span>`;
  } catch {
    const escaped = tex.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
    return `<code class="math-error">${escaped}</code>`;
  }
}
