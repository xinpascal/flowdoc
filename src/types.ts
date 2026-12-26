import type { Root, Heading } from 'mdast';

export interface HeadingInfo {
  depth: number;
  text: string;
  id: string;
  node: Heading;
}

export interface ParsedDoc {
  slug: string;
  sourcePath: string;
  /** Output path relative to the built site root, using forward slashes. */
  outFile: string;
  title: string;
  description: string;
  order: number;
  mdast: Root;
  headings: HeadingInfo[];
  headingIds: Map<Heading, string>;
  isHome: boolean;
}

export interface SiteModel {
  title: string;
  inputDir: string;
  docs: ParsedDoc[];
  home?: ParsedDoc;
}

export interface MermaidResult {
  svg: string;
  width: number;
  height: number;
  error?: string;
}

export interface BuildOptions {
  input: string;
  out: string;
  formats: Array<'web' | 'pdf' | 'docx'>;
  title?: string;
  fileName?: string;
}
