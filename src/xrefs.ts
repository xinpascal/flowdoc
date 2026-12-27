import type { Nodes, Root } from 'mdast';
import { asReportBlock } from './extensions.js';

export interface XrefEntry {
  kind: 'fig' | 'tab' | 'src';
  number: number;
  id: string;
  anchorId: string;
  node?: Nodes;
}

export interface XrefState {
  entries: XrefEntry[];
  byNode: Map<Nodes, XrefEntry>;
  byKey: Map<string, XrefEntry>;
}

export function sourceAnchorId(id: string): string {
  return `source-${id.replace(/[^\w-]+/g, '-')}`;
}

export function addSourceXrefs(xrefs: XrefState, sources: Array<{ id?: string }> = []): void {
  sources.forEach((source, index) => {
    if (!source.id) return;
    xrefs.byKey.set(`src:${source.id}`, { kind: 'src', number: index + 1, id: source.id, anchorId: sourceAnchorId(source.id) });
  });
}

export function indexXrefs(root: Root): XrefState {
  const entries: XrefEntry[] = [];
  const byNode = new Map<Nodes, XrefEntry>();
  const byKey = new Map<string, XrefEntry>();
  let figures = 0;
  let tables = 0;
  const walkNodes = (nodes: Nodes[]): void => {
    for (const node of nodes) {
      const block = asReportBlock(node);
      if (block && (block.kind === 'figure' || block.kind === 'table')) {
        const kind = block.kind === 'figure' ? 'fig' : 'tab';
        const number = kind === 'fig' ? ++figures : ++tables;
        const id = block.attrs.id?.trim() || String(number);
        const anchorId = `${kind}-${id.replace(/[^\w-]+/g, '-')}`;
        const entry: XrefEntry = { kind, number, id, anchorId, node };
        entries.push(entry);
        byNode.set(node, entry);
        if (!byKey.has(`${kind}:${id}`)) byKey.set(`${kind}:${id}`, entry);
        continue;
      }
      if ('children' in node && Array.isArray(node.children)) walkNodes(node.children as Nodes[]);
      const tabs = (node as { tabs?: { children?: Nodes[] }[] }).tabs;
      if (Array.isArray(tabs)) {
        for (const tab of tabs) if (tab.children) walkNodes(tab.children);
      }
    }
  };
  walkNodes(root.children as Nodes[]);
  return { entries, byNode, byKey };
}
