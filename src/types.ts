import type { Root, Heading } from 'mdast';
import type { Theme, ThemeEntry } from './themes.js';

export interface HeadingInfo {
  depth: number;
  text: string;
  id: string;
  node: Heading;
  unnumbered: boolean;
  number?: string;
  badges: string[];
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
  headingNumbers: Map<Heading, string>;
  titleNumber?: string;
  unnumbered?: boolean;
  sectionKey?: string;
  sectionTitle?: string;
  sectionNumber?: string;
  /** Set when shiftHeadingLevelBy promotes a leading heading to the document title. */
  headingTitle?: string;
  isHome: boolean;
  /** Optional root directory that local asset paths must stay inside. */
  assetRoot?: string;
}

export interface SiteModel {
  title: string;
  inputDir: string;
  theme: Theme;
  themes: ThemeEntry[];
  defaultTheme: string;
  headingNumbers: boolean;
  playground: boolean;
  allowRawHtml: boolean;
  offline: boolean;
  lang: string;
  shiftHeadingLevelBy: number;
  sectionOrder: string[];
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
  theme?: string;
  headingNumbers?: boolean;
  playground?: boolean;
  allowRawHtml?: boolean;
  offline?: boolean;
  lang?: string;
  shiftHeadingLevelBy?: number;
  manifest?: boolean;
}
