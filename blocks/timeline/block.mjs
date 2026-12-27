const TIMELINE_STYLE = `
<style data-flowdoc-block="timeline">
.fd-timeline { margin: 20px 0; padding: 16px 18px; border: 1px solid var(--line, #d8d2c6); border-radius: 10px; background: var(--panel, #f5f5f5); }
.fd-timeline-title { margin: 0 0 12px; color: var(--fg-primary, #1c1b1a); font-weight: 650; font-size: 0.95rem; }
.fd-timeline-list { list-style: none; margin: 0; padding: 0; }
.fd-timeline-item { position: relative; display: grid; grid-template-columns: minmax(88px, max-content) minmax(0, 1fr); gap: 12px; padding: 0 0 14px 16px; border-left: 2px solid var(--line-active, #bdbdbd); margin-left: 5px; }
.fd-timeline-item:last-child { padding-bottom: 4px; }
.fd-timeline-item::before { content: ""; position: absolute; left: -6px; top: 4px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent, #205ea6); box-shadow: 0 0 0 2px var(--panel, #f5f5f5); }
.fd-timeline-time { color: var(--accent, #205ea6); font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.8rem; font-weight: 600; white-space: nowrap; padding-top: 1px; }
.fd-timeline-text { color: var(--fg-secondary, #1f1f1f); font-size: 0.9rem; line-height: 1.45; }
.fd-timeline-time:empty { display: none; }
.fd-timeline-item:has(.fd-timeline-time:empty) { grid-template-columns: 1fr; }
@media print { .fd-timeline-item { break-inside: avoid; } }
</style>
`;

function collectItems(node, plainText, items) {
  if (node.type === 'listItem') {
    const raw = plainText(node).replace(/\s+/g, ' ').trim();
    if (raw) {
      const match = /^(\d{1,2}:\d{2}(?:\s*[A-Z]{2,5})?|\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?)\s*[-–—:|]\s*(.+)$/.exec(raw);
      if (match) items.push({ time: match[1], text: match[2] });
      else items.push({ time: '', text: raw });
    }
    return;
  }
  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) collectItems(child, plainText, items);
  }
}

export default [
  {
    name: 'timeline',
    label: 'Timeline',
    renderHtml(ctx) {
      const { attrs, children, plainText, escapeHtml } = ctx;
      const items = [];
      collectItems({ children }, plainText, items);
      const title = attrs.title || 'Timeline';
      if (items.length === 0) return `<div class="fd-timeline"><div class="fd-timeline-title">${escapeHtml(title)}</div>${ctx.childrenHtml}</div>`;
      const rows = items
        .map((item) => `<li class="fd-timeline-item"><span class="fd-timeline-time">${escapeHtml(item.time)}</span><span class="fd-timeline-text">${escapeHtml(item.text)}</span></li>`)
        .join('');
      return `${TIMELINE_STYLE}<section class="fd-timeline" aria-label="${escapeHtml(title)}"><div class="fd-timeline-title">${escapeHtml(title)}</div><ol class="fd-timeline-list">${rows}</ol></section>`;
    },
  },
];
