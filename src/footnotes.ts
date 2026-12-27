import type { Nodes, Root } from 'mdast';

export interface FootnoteDefinitionNode {
  type: 'footnoteDefinition';
  identifier: string;
  children: Nodes[];
}

export interface FootnoteReferenceNode {
  type: 'footnoteReference';
  identifier: string;
  label?: string;
}

export interface FootnoteEntry {
  identifier: string;
  number: number;
  node: FootnoteDefinitionNode;
}

export interface FootnoteState {
  entries: FootnoteEntry[];
  numbers: Map<string, number>;
}

export function isFootnoteDefinition(node: Nodes): node is Nodes & FootnoteDefinitionNode {
  return (node as { type: string }).type === 'footnoteDefinition';
}

export function isFootnoteReference(node: Nodes): node is Nodes & FootnoteReferenceNode {
  return (node as { type: string }).type === 'footnoteReference';
}

export function indexFootnotes(root: Root): FootnoteState {
  const definitions = new Map<string, FootnoteDefinitionNode>();
  const definitionOrder: string[] = [];
  for (const child of root.children as Nodes[]) {
    if (!isFootnoteDefinition(child)) continue;
    if (!definitions.has(child.identifier)) {
      definitions.set(child.identifier, child);
      definitionOrder.push(child.identifier);
    }
  }

  const referenceOrder: string[] = [];
  const seen = new Set<string>();
  const visit = (node: Nodes): void => {
    if (isFootnoteDefinition(node)) return;
    if (isFootnoteReference(node)) {
      if (!seen.has(node.identifier)) {
        seen.add(node.identifier);
        referenceOrder.push(node.identifier);
      }
      return;
    }
    if ('children' in node && Array.isArray(node.children)) {
      for (const child of node.children as Nodes[]) visit(child);
    }
  };
  for (const child of root.children as Nodes[]) visit(child);

  const ordered = [
    ...referenceOrder.filter((identifier) => definitions.has(identifier)),
    ...definitionOrder.filter((identifier) => !seen.has(identifier)),
  ];
  const entries: FootnoteEntry[] = [];
  const numbers = new Map<string, number>();
  ordered.forEach((identifier, index) => {
    const number = index + 1;
    numbers.set(identifier, number);
    entries.push({ identifier, number, node: definitions.get(identifier)! });
  });
  return { entries, numbers };
}
