import { statSync, writeFileSync } from 'node:fs';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  type IBorderOptions,
  type IParagraphOptions,
  type ParagraphChild,
} from 'docx';
import { estimatePageNumbers } from 'docx/layout';
import type { Blockquote, Code, Heading, Image, Link, List, ListItem, Nodes, Table as MdTable, TableCell as MdTableCell, TableRow as MdTableRow } from 'mdast';
import { localAssetPath } from './assets.js';
import { parseCodeMeta } from './codeMeta.js';
import { ADMONITION_LABELS, asAdmonition, asBadge, asCritic, asFile, asPluginBlock, asReportBlock, asScript, asTabs, asXref, getBlockPlugin, isToc, type AdmonitionKind, type FileNode } from './extensions.js';
import { fileTypeInfo, formatFileSize } from './fileCard.js';
import { chartSizeAttr, renderChartSvg } from './chart.js';
import { dataTableFromMarkdownTable, loadDataTable, type DataTable } from './dataTable.js';
import { indexFootnotes, isFootnoteDefinition, isFootnoteReference, type FootnoteState } from './footnotes.js';
import { reportFooterText, type ReportMetadata } from './reportMeta.js';
import { addSourceXrefs, indexXrefs, type XrefState } from './xrefs.js';
import { headingLabel } from './markdown.js';
import { renderMermaid } from './mermaid.js';
import { Rasterizer } from './raster.js';
import type { Theme } from './themes.js';
import type { ParsedDoc, SiteModel } from './types.js';

type HeadingDecor = 'plain' | 'blue' | 'indigo' | 'green' | 'deep-orange' | 'pink' | 'purple';

const HEADING_DECOR: Record<string, HeadingDecor> = {
  'material-blue': 'blue',
  'material-indigo': 'indigo',
  'material-green': 'green',
  'material-deep-orange': 'deep-orange',
  'material-pink': 'pink',
  'material-purple': 'purple',
};

interface DocxStyle {
  font: string;
  mono: string;
  decor: HeadingDecor;
  ink: string;
  panel: string;
  line: string;
  lineActive: string;
  faint: string;
  muted: string;
  primary: string;
  secondary: string;
  accent: string;
  critical: string;
  admonition: Record<AdmonitionKind, { bg: string; fg: string }>;
}

interface RunStyle {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  underline?: boolean;
  underlineColor?: string;
  color?: string;
  font?: string;
  size?: number;
  shading?: string;
  subScript?: boolean;
  superScript?: boolean;
}

interface DocxContext {
  doc: ParsedDoc;
  rasterizer: Rasterizer;
  contentWidth: number;
  style: DocxStyle;
  footnotes?: FootnoteState;
  xrefs?: XrefState;
  headingOffset?: number;
}

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];

function toHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return fallback;
  let hex = match[1].toUpperCase();
  if (hex.length === 3) hex = hex.split('').map((char) => char + char).join('');
  return hex;
}

function mixHex(color: string, target: string, weight: number): string {
  const parse = (value: string): [number, number, number] => {
    const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
    if (!match) return [0, 0, 0];
    const hex = match[1];
    return [Number.parseInt(hex.slice(0, 2), 16), Number.parseInt(hex.slice(2, 4), 16), Number.parseInt(hex.slice(4, 6), 16)];
  };
  const a = parse(color);
  const b = parse(target);
  const blend = a.map((channel, index) => Math.round(channel * weight + b[index] * (1 - weight)));
  return `#${blend.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function firstFont(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const first = value.split(',')[0]?.trim().replace(/^["']|["']$/g, '');
  return first || fallback;
}

function docxStyle(theme: Theme): DocxStyle {
  const palette = theme.light;
  const decor = HEADING_DECOR[theme.name] ?? 'plain';
  return {
    font: firstFont(theme.fontSans, 'Arial'),
    mono: firstFont(theme.fontMono, 'Consolas'),
    decor,
    ink: toHex(palette.ink, 'FFFFFF'),
    panel: toHex(palette.panel, 'F5F5F5'),
    line: toHex(palette.line, 'EEEEEE'),
    lineActive: toHex(palette.lineActive, 'BDBDBD'),
    faint: toHex(palette.faint, 'A8A8A8'),
    muted: toHex(palette.muted, '6E6E6E'),
    primary: toHex(palette.foreground, '100F0F'),
    secondary: toHex(palette.foregroundSecondary, '1F1F1F'),
    accent: toHex(palette.accent, '205EA6'),
    critical: toHex(palette.diagram.critical, 'AF3029'),
    admonition: {
      note: { bg: '2563EB', fg: 'FFFFFF' },
      tip: { bg: '16A34A', fg: 'FFFFFF' },
      important: { bg: '7C3AED', fg: 'FFFFFF' },
      warning: { bg: 'F59E0B', fg: '1F1F1F' },
      caution: { bg: 'DC2626', fg: 'FFFFFF' },
    },
  };
}

const fill = (color: string) => ({ type: ShadingType.CLEAR, color: 'auto', fill: color }) as const;
const PAD_PT = 8;
const HEADING_PAD_PT = 4;
const BOX_PAD = 144;
const line = (
  color: string,
  size: number,
  style: (typeof BorderStyle)[keyof typeof BorderStyle] = BorderStyle.SINGLE,
  space: number = 4
): IBorderOptions => ({
  color,
  style,
  size,
  space,
});
const allBorders = (color: string, size: number, style: (typeof BorderStyle)[keyof typeof BorderStyle] = BorderStyle.SINGLE, space = PAD_PT) => ({
  top: line(color, size, style, space),
  bottom: line(color, size, style, space),
  left: line(color, size, style, space),
  right: line(color, size, style, space),
});
const headingBorders = (color: string, size: number) => allBorders(color, size, BorderStyle.SINGLE, HEADING_PAD_PT);

interface HeadingSpec {
  run: RunStyle;
  paragraph: Partial<IParagraphOptions>;
}

function headingSpec(ctx: DocxContext, level: number): HeadingSpec {
  const s = ctx.style;
  const size = level === 1 ? 36 : level === 2 ? 30 : level === 3 ? 26 : level === 4 ? 23 : 21;
  const base: HeadingSpec = {
    run: { color: s.primary, font: s.font, size, bold: true },
    paragraph: {
      spacing: {
        before: level === 1 ? 280 : 240,
        after: level === 1 ? 240 : level === 2 ? 200 : 160,
        line: 240,
      },
    },
  };
  if (level > 3) return base;
  switch (s.decor) {
    case 'blue':
      if (level === 1) return { run: base.run, paragraph: { ...base.paragraph, alignment: AlignmentType.CENTER } };
      return { run: base.run, paragraph: { ...base.paragraph, border: { left: line(s.primary, 48, BorderStyle.SINGLE, HEADING_PAD_PT) } } };
    case 'indigo':
      if (level === 1) return { run: base.run, paragraph: { ...base.paragraph, border: { bottom: line(s.primary, 24, BorderStyle.SINGLE, HEADING_PAD_PT) } } };
      if (level === 2) return { run: base.run, paragraph: { ...base.paragraph, border: { bottom: line(s.primary, 12, BorderStyle.SINGLE, HEADING_PAD_PT) } } };
      return { run: base.run, paragraph: { ...base.paragraph, border: { bottom: line(s.primary, 6, BorderStyle.DOTTED, HEADING_PAD_PT) } } };
    case 'green':
      return {
        run: { ...base.run, color: s.ink },
        paragraph: { ...base.paragraph, alignment: AlignmentType.CENTER, shading: fill(s.primary), border: headingBorders(s.primary, 4) },
      };
    case 'deep-orange':
      if (level === 1) {
        return { run: { ...base.run, color: s.ink }, paragraph: { ...base.paragraph, shading: fill(s.primary), border: headingBorders(s.primary, 12) } };
      }
      if (level === 2) {
        return { run: base.run, paragraph: { ...base.paragraph, shading: fill(s.panel), border: headingBorders(s.primary, 8) } };
      }
      return { run: { ...base.run, underline: true, underlineColor: s.primary }, paragraph: base.paragraph };
    case 'pink':
      if (level === 1) {
        return { run: base.run, paragraph: { ...base.paragraph, shading: fill(s.panel), border: headingBorders(s.primary, 16) } };
      }
      if (level === 2) {
        return { run: base.run, paragraph: { ...base.paragraph, border: headingBorders(s.primary, 8) } };
      }
      return { run: base.run, paragraph: { ...base.paragraph, border: { bottom: line(s.primary, 8, BorderStyle.DASHED, HEADING_PAD_PT) } } };
    case 'purple':
      if (level === 1) {
        return {
          run: base.run,
          paragraph: { ...base.paragraph, alignment: AlignmentType.CENTER, border: { top: line(s.primary, 16, BorderStyle.SINGLE, HEADING_PAD_PT), bottom: line(s.primary, 16, BorderStyle.SINGLE, HEADING_PAD_PT) } },
        };
      }
      if (level === 2) {
        return { run: base.run, paragraph: { ...base.paragraph, alignment: AlignmentType.CENTER, border: { bottom: line(s.primary, 12, BorderStyle.SINGLE, HEADING_PAD_PT) } } };
      }
      return { run: base.run, paragraph: { ...base.paragraph, alignment: AlignmentType.CENTER, border: { bottom: line(s.faint, 6, BorderStyle.SINGLE, HEADING_PAD_PT) } } };
    default:
      return base;
  }
}

function imageRun(
  image: { data: Buffer; type: 'png' | 'jpg' | 'gif' | 'bmp'; width: number; height: number },
  alt: string,
  maxWidth: number,
  maxHeight = 720
): ImageRun {
  const width = image.width > 0 ? image.width : maxWidth;
  const height = image.height > 0 ? image.height : maxWidth / 2;
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return new ImageRun({
    type: image.type,
    data: image.data,
    transformation: { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) },
    altText: { title: alt, description: alt, name: alt },
  });
}

function runStyle(ctx: DocxContext, style: RunStyle): Required<Pick<RunStyle, 'color' | 'font' | 'size'>> & RunStyle {
  return { color: ctx.style.secondary, font: ctx.style.font, size: 21, ...style };
}

function textRun(ctx: DocxContext, text: string, style: RunStyle): TextRun {
  const merged = runStyle(ctx, style);
  return new TextRun({
    text,
    bold: merged.bold,
    italics: merged.italics,
    strike: merged.strike,
    color: merged.color,
    font: merged.font,
    size: merged.size,
    shading: merged.shading ? fill(merged.shading) : undefined,
    subScript: merged.subScript,
    superScript: merged.superScript,
    underline: merged.underline ? { type: UnderlineType.SINGLE, color: merged.underlineColor ?? ctx.style.accent } : undefined,
  });
}

function badgeRun(ctx: DocxContext, value: string, referenceSize = 21): TextRun {
  const size = Math.max(14, Math.min(18, referenceSize - 6));
  return new TextRun({
    text: ` ${value}`,
    font: ctx.style.font,
    size,
    bold: true,
    color: 'FFFFFF',
    shading: fill('16A34A'),
  });
}

function fileCardSize(ctx: DocxContext, file: FileNode): string | undefined {
  if (file.size?.trim()) return file.size.trim();
  const path = localAssetPath(file.href, ctx.doc);
  if (!path) return undefined;
  try {
    return formatFileSize(statSync(path).size);
  } catch {
    return undefined;
  }
}

function fileCardRuns(ctx: DocxContext, file: FileNode, style: RunStyle = {}): ParagraphChild[] {
  const info = fileTypeInfo(file.name || file.href);
  const merged = runStyle(ctx, style);
  const small = Math.max(14, (merged.size ?? 21) - 4);
  const size = fileCardSize(ctx, file);
  const runs: ParagraphChild[] = [
    new TextRun({ text: ` ${info.label} `, font: ctx.style.font, size: small, bold: true, color: 'FFFFFF', shading: fill(info.color) }),
    textRun(ctx, `  ${file.name}`, { ...style, bold: true, color: style.color ?? ctx.style.primary }),
  ];
  if (size) runs.push(textRun(ctx, `  ${size}`, { ...style, color: ctx.style.muted, size: small }));
  return runs;
}

async function inlineNodes(nodes: Nodes[], ctx: DocxContext, style: RunStyle = {}): Promise<ParagraphChild[]> {
  const out: ParagraphChild[] = [];
  for (const node of nodes) {
    const badge = asBadge(node);
    if (badge) {
      const merged = runStyle(ctx, style);
      out.push(badgeRun(ctx, badge.value, merged.size ?? 21));
      continue;
    }
    const critic = asCritic(node);
    if (critic) {
      const deleted: RunStyle = { ...style, strike: true, shading: 'FECACA', color: '991B1B' };
      const inserted: RunStyle = { ...style, underline: true, underlineColor: '14532D', shading: 'BBF7D0', color: '14532D' };
      if (critic.kind === 'delete') out.push(textRun(ctx, critic.value ?? '', deleted));
      else if (critic.kind === 'insert') out.push(textRun(ctx, critic.value ?? '', inserted));
      else if (critic.kind === 'highlight') out.push(textRun(ctx, critic.value ?? '', { ...style, shading: 'FDE047' }));
      else {
        out.push(textRun(ctx, critic.oldValue ?? '', deleted));
        out.push(textRun(ctx, ' ', style));
        out.push(textRun(ctx, critic.newValue ?? '', inserted));
      }
      continue;
    }
    const script = asScript(node);
    if (script) {
      out.push(textRun(ctx, script.value, { ...style, ...(script.kind === 'sub' ? { subScript: true } : { superScript: true }) }));
      continue;
    }
    const file = asFile(node);
    if (file) {
      out.push(...fileCardRuns(ctx, file, style));
      continue;
    }
    const xref = asXref(node);
    if (xref) {
      const entry = ctx.xrefs?.byKey.get(`${xref.kind}:${xref.id}`);
      const label = entry ? (entry.kind === 'src' ? `[${entry.number}]` : `${entry.kind === 'fig' ? 'Figure' : 'Table'} ${entry.number}`) : `[@${xref.kind}:${xref.id}]`;
      out.push(textRun(ctx, label, { ...style, color: ctx.style.accent }));
      continue;
    }
    if (isFootnoteReference(node)) {
      const number = ctx.footnotes?.numbers.get(node.identifier);
      if (number !== undefined) {
        const merged = runStyle(ctx, style);
        out.push(textRun(ctx, `[${number}]`, {
          ...style,
          superScript: true,
          color: ctx.style.accent,
          size: Math.max(14, (merged.size ?? 21) - 4),
        }));
      }
      continue;
    }
    switch (node.type) {
      case 'text': {
        if (node.value) out.push(textRun(ctx, node.value, style));
        break;
      }
      case 'inlineCode': {
        const merged = runStyle(ctx, style);
        out.push(new TextRun({
          text: node.value,
          font: ctx.style.mono,
          size: Math.max(16, merged.size - 2),
          color: style.color ?? ctx.style.primary,
          shading: fill(ctx.style.panel),
        }));
        break;
      }
      case 'inlineMath': {
        try {
          const image = await ctx.rasterizer.math((node as unknown as { value: string }).value, false);
          out.push(new ImageRun({ type: 'png', data: image.data, transformation: { width: Math.max(1, Math.round(image.width)), height: Math.max(1, Math.round(image.height)) } }));
        } catch {
          const merged = runStyle(ctx, style);
          out.push(new TextRun({ text: (node as unknown as { value: string }).value, font: ctx.style.mono, size: merged.size, color: merged.color, italics: true }));
        }
        break;
      }
      case 'strong':
        out.push(...(await inlineNodes(node.children as Nodes[], ctx, { ...style, bold: true })));
        break;
      case 'emphasis':
        out.push(...(await inlineNodes(node.children as Nodes[], ctx, { ...style, italics: true })));
        break;
      case 'delete':
        out.push(...(await inlineNodes(node.children as Nodes[], ctx, { ...style, strike: true })));
        break;
      case 'break':
        out.push(new TextRun({ break: 1 }));
        break;
      case 'link': {
        const link = node as Link;
        const linkStyle: RunStyle = { ...style, color: ctx.style.accent, underline: true, underlineColor: ctx.style.accent };
        const label = await inlineNodes(link.children as Nodes[], ctx, linkStyle);
        if (/^https?:\/\//i.test(link.url)) {
          out.push(new ExternalHyperlink({ link: link.url, children: label.filter((child): child is TextRun => child instanceof TextRun) }));
        } else {
          out.push(...label);
        }
        break;
      }
      case 'image': {
        const image = node as Image;
        const path = localAssetPath(image.url, ctx.doc);
        if (path) {
          try {
            const file = await ctx.rasterizer.imageFile(path);
            out.push(imageRun(file, image.alt ?? '', ctx.contentWidth));
          } catch {
            out.push(textRun(ctx, `[${image.alt ?? image.url}]`, { ...style, italics: true, color: ctx.style.muted }));
          }
        } else {
          out.push(textRun(ctx, `[${image.alt ?? image.url}]`, { ...style, italics: true, color: ctx.style.muted }));
        }
        break;
      }
      case 'html':
        if (node.value.trim()) out.push(textRun(ctx, node.value.replace(/<[^>]+>/g, ''), style));
        break;
      default:
        if ('children' in node && Array.isArray(node.children)) out.push(...(await inlineNodes(node.children as Nodes[], ctx, style)));
    }
  }
  return out;
}

function paragraph(children: ParagraphChild[], extra: Partial<IParagraphOptions> = {}): Paragraph {
  return new Paragraph({ children, spacing: { after: 140, line: 300 }, ...extra });
}

function headingParagraph(ctx: DocxContext, level: number, children: ParagraphChild[]): Paragraph {
  const spec = headingSpec(ctx, level);
  return new Paragraph({
    heading: HEADINGS[Math.min(level, HEADINGS.length) - 1],
    ...spec.paragraph,
    children,
  });
}

function headingRunStyle(ctx: DocxContext, level: number): RunStyle {
  return headingSpec(ctx, level).run;
}

function docxDataTable(ctx: DocxContext, table: DataTable): Table {
  const border: IBorderOptions = { color: ctx.style.secondary, style: BorderStyle.SINGLE, size: 6 };
  const margins = { top: BOX_PAD, bottom: BOX_PAD, left: BOX_PAD, right: BOX_PAD };
  const header = table.columns.map((column, index) => new TableCell({
    shading: fill(ctx.style.panel),
    margins,
    children: [new Paragraph({
      alignment: table.numeric[index] ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { before: 0, after: 0, line: 280 },
      children: [textRun(ctx, column, { bold: true, color: ctx.style.primary })],
    })],
  }));
  const rows = table.rows.map((row) => new TableRow({
    children: row.map((cell, index) => new TableCell({
      margins,
      children: [new Paragraph({
        alignment: table.numeric[index] ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 280 },
        children: [textRun(ctx, cell, {})],
      })],
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: [new TableRow({ tableHeader: true, children: header }), ...rows],
  });
}

async function blockChildren(nodes: Nodes[], ctx: DocxContext, listDepth = 0): Promise<(Paragraph | Table)[]> {
  const out: (Paragraph | Table)[] = [];
  for (const node of nodes) {
    if (isFootnoteDefinition(node)) continue;
    const pluginBlock = asPluginBlock(node);
    if (pluginBlock) {
      const plugin = getBlockPlugin(pluginBlock.kind);
      const label = pluginBlock.attrs.title || plugin?.label;
      if (label) out.push(paragraph([textRun(ctx, label, { bold: true, color: ctx.style.primary, size: 22 })], { spacing: { before: 120, after: 80 } }));
      out.push(...(await blockChildren(pluginBlock.children, ctx, listDepth)));
      continue;
    }
    const report = asReportBlock(node);
    if (report) {
      if (report.kind === 'figure') {
        const entry = ctx.xrefs?.byNode.get(node);
        const caption = report.attrs.caption || report.attrs.title || '';
        if (report.attrs.src) {
          const path = localAssetPath(report.attrs.src, ctx.doc);
          if (path) {
            try {
              const file = await ctx.rasterizer.imageFile(path);
              out.push(paragraph([imageRun(file, report.attrs.alt || caption, ctx.contentWidth)], { alignment: AlignmentType.CENTER }));
            } catch {
              out.push(paragraph([textRun(ctx, `[${report.attrs.alt || report.attrs.src}]`, { italics: true, color: ctx.style.muted })], { alignment: AlignmentType.CENTER }));
            }
          } else {
            out.push(paragraph([textRun(ctx, `[${report.attrs.alt || report.attrs.src}]`, { italics: true, color: ctx.style.muted })], { alignment: AlignmentType.CENTER }));
          }
        } else {
          out.push(...(await blockChildren(report.children, ctx, listDepth)));
        }
        const label = entry ? `Figure ${entry.number}${caption ? `: ${caption}` : ''}` : caption;
        if (label) out.push(paragraph([textRun(ctx, label, { size: 18, color: ctx.style.muted, italics: true })], { alignment: AlignmentType.CENTER, spacing: { after: 160, line: 240 } }));
        continue;
      }
      if (report.kind === 'table') {
        const entry = ctx.xrefs?.byNode.get(node);
        const caption = report.attrs.caption || report.attrs.title || '';
        const label = entry ? `Table ${entry.number}${caption ? `: ${caption}` : ''}` : caption;
        if (label) out.push(paragraph([textRun(ctx, label, { size: 18, color: ctx.style.muted, italics: true, bold: true })], { spacing: { before: 100, after: 60, line: 240 } }));
        out.push(...(await blockChildren(report.children, ctx, listDepth)));
        continue;
      }
      const statusColors: Record<string, string> = {
        draft: '64748B',
        'needs-review': '2563EB',
        'needs-decision': 'D97706',
        approved: '16A34A',
        blocked: 'DC2626',
      };
      let label = report.kind === 'summary' ? 'Summary' : report.kind === 'actions' ? 'Actions' : report.kind === 'metrics' ? 'Metrics' : 'Decision required';
      if (report.kind === 'details') label = report.attrs.title || 'Details';
      else if (report.kind === 'evidence') label = report.attrs.title || 'Evidence';
      else if (report.kind === 'datatable') label = report.attrs.title || 'Data';
      else if (report.kind === 'chart') label = report.attrs.title || 'Chart';
      else if (report.kind === 'risk') label = report.attrs.title || 'Risk';
      else if (report.kind === 'assumption') label = report.attrs.title || 'Assumption';
      else if (report.kind === 'limitation') label = report.attrs.title || 'Limitation';
      let color = ctx.style.primary;
      if (report.kind === 'status') {
        const state = report.attrs.state || 'draft';
        label = `Status: ${report.attrs.label || state.replace(/[-_]+/g, ' ')}`;
        color = statusColors[state] ?? '64748B';
      } else if (report.kind === 'decision') {
        color = 'D97706';
        if (report.attrs.owner) label = `${label} · ${report.attrs.owner}`;
      } else if (report.kind === 'risk') {
        color = 'DC2626';
      } else if (report.kind === 'assumption') {
        color = '7C3AED';
      } else if (report.kind === 'limitation') {
        color = 'D97706';
      }
      out.push(new Paragraph({
        shading: fill(report.kind === 'status' ? mixHex(color, ctx.style.ink, 0.12) : ctx.style.panel),
        border: allBorders(report.kind === 'status' ? mixHex(color, ctx.style.ink, 0.12) : ctx.style.panel, 4),
        spacing: { before: 120, after: 80, line: 280 },
        children: [textRun(ctx, label, { bold: true, color })],
      }));
      if (report.kind === 'datatable' && report.attrs.src) {
        const loaded = loadDataTable(report.attrs.src, ctx.doc);
        if (loaded.error) out.push(paragraph([textRun(ctx, loaded.error, { color: ctx.style.critical })]));
        else out.push(docxDataTable(ctx, loaded.table!));
      } else if (report.kind === 'chart' && (report.attrs.src || report.children.some((child) => child.type === 'table'))) {
        let table: DataTable | undefined;
        let dataError: string | undefined;
        if (report.attrs.src) {
          const loaded = loadDataTable(report.attrs.src, ctx.doc);
          table = loaded.table;
          dataError = loaded.error;
        } else {
          const tableNode = report.children.find((child) => child.type === 'table') as unknown as Parameters<typeof dataTableFromMarkdownTable>[0] | undefined;
          if (tableNode) table = dataTableFromMarkdownTable(tableNode);
        }
        if (dataError || !table) out.push(paragraph([textRun(ctx, dataError || 'Chart data is missing.', { color: ctx.style.critical })]));
        else {
          const chart = renderChartSvg(table, { type: report.attrs.type, x: report.attrs.x, y: report.attrs.y, width: chartSizeAttr(report.attrs.width), height: chartSizeAttr(report.attrs.height) });
          if (chart.error || !chart.svg) out.push(paragraph([textRun(ctx, chart.error || 'Chart could not be rendered.', { color: ctx.style.critical })]));
          else {
            const png = await ctx.rasterizer.diagram(chart.svg, chart.width, chart.height);
            out.push(paragraph([imageRun(png, report.attrs.title || 'Chart', ctx.contentWidth)], { alignment: AlignmentType.CENTER }));
          }
        }
      } else {
        out.push(...(await blockChildren(report.children, ctx, listDepth)));
      }
      continue;
    }
    const admonition = asAdmonition(node);
    if (admonition) {
      const colors = ctx.style.admonition[admonition.kind];
      const title = admonition.title ?? ADMONITION_LABELS[admonition.kind];
      const bodyTint = mixHex(colors.bg, ctx.style.ink, 0.12);
      // Same-color paragraph borders are invisible but supply the padding around shading.
      const titleBorder = {
        top: line(colors.bg, 4, BorderStyle.SINGLE, PAD_PT),
        left: line(colors.bg, 4, BorderStyle.SINGLE, PAD_PT),
        right: line(colors.bg, 4, BorderStyle.SINGLE, PAD_PT),
        bottom: line(colors.bg, 4, BorderStyle.SINGLE, 2),
      };
      const bodyBorder = {
        top: line(bodyTint, 4, BorderStyle.SINGLE, 2),
        left: line(bodyTint, 4, BorderStyle.SINGLE, PAD_PT),
        right: line(bodyTint, 4, BorderStyle.SINGLE, PAD_PT),
        bottom: line(bodyTint, 4, BorderStyle.SINGLE, PAD_PT),
      };
      out.push(new Paragraph({
        border: titleBorder,
        shading: fill(colors.bg),
        spacing: { before: 120, after: 0, line: 280 },
        children: [textRun(ctx, title, { bold: true, color: colors.fg })],
      }));
      for (const child of admonition.children) {
        if (child.type === 'paragraph') {
          out.push(new Paragraph({
            border: bodyBorder,
            shading: fill(bodyTint),
            spacing: { before: 0, after: 120, line: 300 },
            children: await inlineNodes(child.children as Nodes[], ctx),
          }));
        } else {
          out.push(...(await blockChildren([child], ctx, listDepth)));
        }
      }
      continue;
    }
    const tabs = asTabs(node);
    if (tabs) {
      for (const tab of tabs.tabs) {
        out.push(paragraph([textRun(ctx, tab.title, { bold: true, color: ctx.style.primary })], { spacing: { before: 120, after: 60 } }));
        out.push(...(await blockChildren(tab.children, ctx, listDepth)));
      }
      continue;
    }
    if (isToc(node)) {
      const headings = ctx.doc.headings.filter((heading) => heading.depth >= 2 && heading.depth <= 3);
      if (headings.length > 0) {
        out.push(paragraph([textRun(ctx, 'Contents', { bold: true, color: ctx.style.primary, size: 24 })], { spacing: { before: 140, after: 80 } }));
        for (const heading of headings) {
          const children: ParagraphChild[] = [textRun(ctx, headingLabel(heading), {})];
          for (const badge of heading.badges) children.push(badgeRun(ctx, badge, 21));
          out.push(paragraph(children, { indent: { left: (heading.depth - 2) * 360 }, spacing: { after: 40, line: 280 } }));
        }
      }
      continue;
    }
    switch (node.type) {
      case 'paragraph': {
        const children = node.children as Nodes[];
        const singleFile = children.length === 1 ? asFile(children[0]) : undefined;
        if (singleFile) {
          out.push(new Paragraph({
            border: allBorders(ctx.style.lineActive, 4),
            shading: fill(ctx.style.panel),
            spacing: { before: 120, after: 120, line: 280 },
            children: fileCardRuns(ctx, singleFile),
          }));
        } else if (children.length === 1 && children[0].type === 'image') {
          out.push(paragraph(await inlineNodes(children, ctx), { alignment: AlignmentType.CENTER }));
        } else {
          out.push(paragraph(await inlineNodes(children, ctx)));
        }
        break;
      }
      case 'heading': {
        const heading = node as Heading;
        const level = Math.min(6, heading.depth + (ctx.headingOffset ?? 0));
        const runStyle = headingRunStyle(ctx, level);
        const children = await inlineNodes(heading.children as Nodes[], ctx, runStyle);
        const number = ctx.doc.headingNumbers.get(heading);
        if (number) children.unshift(textRun(ctx, `${number} `, runStyle));
        out.push(headingParagraph(ctx, level, children));
        break;
      }
      case 'math': {
        try {
          const image = await ctx.rasterizer.math((node as unknown as { value: string }).value, true);
          out.push(paragraph([imageRun(image, 'Math equation', ctx.contentWidth)], { alignment: AlignmentType.CENTER }));
        } catch {
          out.push(paragraph([textRun(ctx, (node as unknown as { value: string }).value, { font: ctx.style.mono, italics: true })], { alignment: AlignmentType.CENTER }));
        }
        break;
      }
      case 'code': {
        const code = node as Code;
        if ((code.lang ?? '').trim().toLowerCase() === 'mermaid') {
          const result = renderMermaid(code.value, undefined, ctx.contentWidth);
          if (result.error) {
            out.push(new Paragraph({
              shading: fill(ctx.style.panel),
              border: allBorders(ctx.style.panel, 4),
              spacing: { before: 140, after: 140, line: 280 },
              children: [textRun(ctx, `Mermaid render error: ${result.error}`, { color: ctx.style.critical })],
            }));
          } else {
            const png = await ctx.rasterizer.diagram(result.svg, result.width, result.height);
            out.push(paragraph([imageRun(png, 'Mermaid diagram', ctx.contentWidth)], { alignment: AlignmentType.CENTER }));
          }
          break;
        }
        const { title, highlightedLines } = parseCodeMeta(code.meta);
        const codeChildren: ParagraphChild[] = [];
        if (title) {
          codeChildren.push(textRun(ctx, title, { font: ctx.style.font, size: 18, color: ctx.style.muted, bold: true }));
          codeChildren.push(new TextRun({ break: 1 }));
        }
        const lines = code.value.replace(/\n$/, '').split('\n');
        lines.forEach((line, index) => {
          const highlighted = highlightedLines.has(index + 1);
          const text = line || (highlighted ? ' ' : '');
          if (text) {
            codeChildren.push(textRun(ctx, text, {
              font: ctx.style.mono,
              size: 18,
              ...(highlighted ? { shading: ctx.style.line } : {}),
            }));
          }
          if (index < lines.length - 1) codeChildren.push(new TextRun({ break: 1 }));
        });
        out.push(new Paragraph({
          shading: fill(ctx.style.panel),
          // Panel-colored borders are invisible but give the shaded code
          // block its padding (paragraph shading alone hugs the text box).
          border: allBorders(ctx.style.panel, 4),
          spacing: { before: 140, after: 220, line: 280 },
          children: codeChildren,
        }));
        break;
      }
      case 'blockquote': {
        for (const child of (node as Blockquote).children) {
          if (child.type === 'paragraph') {
            out.push(new Paragraph({
              border: {
                top: line(ctx.style.panel, 4, BorderStyle.SINGLE, PAD_PT),
                bottom: line(ctx.style.panel, 4, BorderStyle.SINGLE, PAD_PT),
                left: line(ctx.style.accent, 18, BorderStyle.SINGLE, PAD_PT),
                right: line(ctx.style.panel, 4, BorderStyle.SINGLE, PAD_PT),
              },
              shading: fill(ctx.style.panel),
              spacing: { before: 80, after: 160, line: 300 },
              children: await inlineNodes(child.children as Nodes[], ctx, { italics: true }),
            }));
          } else {
            out.push(...(await blockChildren([child], ctx, listDepth)));
          }
        }
        break;
      }
      case 'list': {
        const list = node as List;
        for (let index = 0; index < list.children.length; index++) {
          const item = list.children[index] as ListItem;
          const task = typeof item.checked === 'boolean';
          const prefix = task ? (item.checked ? '☑ ' : '☐ ') : list.ordered ? `${(list.start ?? 1) + index}. ` : '• ';
          const lead = item.children[0];
          const firstChildren: ParagraphChild[] = [textRun(ctx, prefix, { color: ctx.style.primary, bold: task || list.ordered === true })];
          if (lead?.type === 'paragraph') {
            firstChildren.push(...(await inlineNodes(lead.children as Nodes[], ctx)));
          }
          const indent = task
            ? { left: 360 + listDepth * 360 }
            : { left: 360 + listDepth * 360, hanging: 220 };
          out.push(paragraph(firstChildren, { indent }));
          const rest = lead?.type === 'paragraph' ? item.children.slice(1) : item.children;
          if (rest.length > 0) out.push(...(await blockChildren(rest, ctx, listDepth + 1)));
        }
        break;
      }
      case 'table': {
        const table = node as MdTable;
        const rows = table.children as MdTableRow[];
        const docxRows = await Promise.all(rows.map(async (row, rowIndex) => {
          const cells = await Promise.all((row.children as MdTableCell[]).map(async (cell, cellIndex) => {
            const alignment = table.align?.[cellIndex];
            const header = rowIndex === 0;
            const children = await inlineNodes(cell.children as Nodes[], ctx, {
              color: header ? ctx.style.primary : ctx.style.secondary,
              bold: header,
            });
            return new TableCell({
              shading: header ? fill(ctx.style.panel) : undefined,
              margins: { top: BOX_PAD, bottom: BOX_PAD, left: BOX_PAD, right: BOX_PAD },
              children: [new Paragraph({
                children,
                alignment: alignment === 'center' ? AlignmentType.CENTER : alignment === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 280 },
              })],
            });
          }));
          return new TableRow({ children: cells });
        }));
        // `space` is only meaningful for paragraph borders; on table borders
        // Word renders it as an inset/gap between adjacent cell borders.
        const border: IBorderOptions = { color: ctx.style.secondary, style: BorderStyle.SINGLE, size: 6 };
        out.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: border,
            bottom: border,
            left: border,
            right: border,
            insideHorizontal: border,
            insideVertical: border,
          },
          rows: docxRows,
        }));
        out.push(paragraph([textRun(ctx, '', {})]));
        break;
      }
      case 'thematicBreak':
        out.push(new Paragraph({ border: { bottom: line(ctx.style.lineActive, 8) }, spacing: { before: 120, after: 180 }, children: [] }));
        break;
      case 'image': {
        const image = node as Image;
        const path = localAssetPath(image.url, ctx.doc);
        if (path) {
          try {
            const file = await ctx.rasterizer.imageFile(path);
            out.push(paragraph([imageRun(file, image.alt ?? '', ctx.contentWidth)], { alignment: AlignmentType.CENTER }));
          } catch {
            out.push(paragraph([textRun(ctx, `[${image.alt ?? image.url}]`, { italics: true, color: ctx.style.muted })]));
          }
        } else {
          out.push(paragraph([textRun(ctx, `[${image.alt ?? image.url}]`, { italics: true, color: ctx.style.muted })]));
        }
        break;
      }
      case 'html': {
        const text = node.value.replace(/<[^>]+>/g, '').trim();
        if (text) out.push(paragraph([textRun(ctx, text, {})]));
        break;
      }
      default:
        if ('children' in node && Array.isArray(node.children)) out.push(...(await blockChildren(node.children as Nodes[], ctx, listDepth)));
    }
  }
  return out;
}

export async function buildDocx(site: SiteModel, rasterizer: Rasterizer, outPath: string): Promise<void> {
  const style = docxStyle(site.theme);
  // A4 with 1in margins; body width is about 6.27in, kept under 600px at 96dpi.
  const ctxTemplate = { rasterizer, contentWidth: 560, style };
  const children: (Paragraph | Table | TableOfContents)[] = [];

  children.push(new Paragraph({
    style: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    spacing: { before: 3000, after: 400 },
    children: [new TextRun({ text: site.title, bold: true, size: 56, font: style.font, color: style.primary })],
  }));
  const subtitle = site.home?.description || site.docs[0]?.description || '';
  if (subtitle) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [new TextRun({ text: subtitle, size: 28, font: style.font, color: style.muted })],
    }));
  }
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(new Paragraph({
    spacing: { after: 240 },
    border: { bottom: line(style.lineActive, 8) },
    children: [new TextRun({ text: 'Contents', bold: true, size: 36, font: style.font, color: style.primary })],
  }));
  const hasSectionHeadings = site.docs.some((doc) => Boolean(doc.sectionTitle));
  children.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: hasSectionHeadings ? '1-4' : '1-3' }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  let lastSectionKey: string | undefined;
  for (let index = 0; index < site.docs.length; index++) {
    const doc = site.docs[index];
    if (index > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
    const footnotes = indexFootnotes(doc.mdast);
    const xrefs = indexXrefs(doc.mdast);
    const ctx: DocxContext = { ...ctxTemplate, doc, footnotes, xrefs, headingOffset: doc.sectionTitle ? 1 : 0 };
    const sectionKey = doc.sectionKey ?? '';
    if (doc.sectionTitle && sectionKey !== lastSectionKey) {
      const sectionLabel = doc.sectionNumber ? `${doc.sectionNumber} ${doc.sectionTitle}` : doc.sectionTitle;
      children.push(headingParagraph(ctx, 1, await inlineNodes([{ type: 'text', value: sectionLabel }], ctx, headingRunStyle(ctx, 1))));
      lastSectionKey = sectionKey;
    }
    const titleLevel = doc.sectionTitle ? 2 : 1;
    const docTitle = doc.titleNumber ? `${doc.titleNumber} ${doc.title}` : doc.title;
    children.push(headingParagraph(ctx, titleLevel, await inlineNodes([{ type: 'text', value: docTitle }], ctx, headingRunStyle(ctx, titleLevel))));
    if (doc.description) {
      children.push(paragraph([textRun(ctx, doc.description, { size: 24, color: style.muted })], { spacing: { after: 260 } }));
    }
    children.push(...(await blockChildren(doc.mdast.children as Nodes[], ctx)));
    if (footnotes.entries.length > 0) {
      children.push(new Paragraph({
        spacing: { before: 220, after: 100 },
        border: { bottom: line(style.lineActive, 4) },
        children: [textRun(ctx, 'Notes', { bold: true, color: style.primary, size: 21 })],
      }));
      for (const entry of footnotes.entries) {
        const definitionChildren = entry.node.children as Nodes[];
        for (let childIndex = 0; childIndex < definitionChildren.length; childIndex++) {
          const child = definitionChildren[childIndex];
          if (child.type === 'paragraph') {
            const runs = await inlineNodes(child.children as Nodes[], ctx, { size: 18, color: style.muted });
            if (childIndex === 0) runs.unshift(textRun(ctx, `[${entry.number}] `, { bold: true, size: 18, color: style.muted }));
            children.push(paragraph(runs, { indent: { left: 360, hanging: 360 }, spacing: { after: 60, line: 260 } }));
          } else {
            children.push(...(await blockChildren([child], ctx)));
          }
        }
      }
    }
  }

  const headingStyle = (level: number) => {
    const spec = headingSpec({ doc: site.docs[0], rasterizer, contentWidth: 560, style }, level);
    return { run: { font: style.font, size: spec.run.size ?? 21, color: spec.run.color, bold: spec.run.bold } };
  };

  const doc = new Document({
    creator: site.title,
    title: site.title,
    description: subtitle,
    pageNumbers: estimatePageNumbers,
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: style.font, size: 21, color: style.secondary },
          paragraph: { spacing: { after: 140, line: 300 } },
        },
        heading1: headingStyle(1),
        heading2: headingStyle(2),
        heading3: headingStyle(3),
        heading4: headingStyle(4),
        heading5: headingStyle(5),
        heading6: headingStyle(6),
        title: { run: { font: style.font, color: style.primary, bold: true } },
      },
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ children: [PageNumber.CURRENT], size: 16, font: style.font, color: style.muted }),
              new TextRun({ text: ' / ', size: 16, font: style.font, color: style.muted }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, font: style.font, color: style.muted }),
            ],
          })],
        }),
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  writeFileSync(outPath, buffer);
}



export async function buildReportDocx(
  reportDoc: ParsedDoc,
  theme: Theme,
  meta: ReportMetadata,
  rasterizer: Rasterizer,
  outPath: string,
  titleOverride?: string
): Promise<void> {
  const style = docxStyle(theme);
  const ctxTemplate = { rasterizer, contentWidth: 560, style };
  const children: (Paragraph | Table | TableOfContents)[] = [];
  const title = titleOverride?.trim() || meta.title || reportDoc.title;
  const description = meta.description || reportDoc.description;
  if (meta.logo) {
    const logoPath = localAssetPath(meta.logo, reportDoc);
    if (logoPath) {
      try {
        const logo = await rasterizer.imageFile(logoPath);
        children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [imageRun(logo, meta.organization || 'Logo', 180)] }));
      } catch {
        // Missing or unreadable logo is non-fatal for DOCX output.
      }
    }
  }
  if (meta.organization) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: meta.status ? 0 : 1400, after: 120 },
      children: [new TextRun({ text: meta.organization, bold: true, size: 20, font: style.font, color: style.muted })],
    }));
  }
  const statusLabels: Record<string, string> = {
    draft: 'Draft',
    'needs-review': 'Needs review',
    'needs-decision': 'Needs decision',
    approved: 'Approved',
    blocked: 'Blocked',
  };
  const statusColors: Record<string, string> = {
    draft: '64748B',
    'needs-review': '2563EB',
    'needs-decision': 'D97706',
    approved: '16A34A',
    blocked: 'DC2626',
  };

  if (meta.status) {
    const status = meta.status;
    const label = statusLabels[status] ?? status.replace(/[-_]+/g, ' ');
    const color = statusColors[status] ?? '64748B';
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1600, after: 260 },
      children: [new TextRun({ text: ` ${label} `, bold: true, size: 20, font: style.font, color: 'FFFFFF', shading: fill(color) })],
    }));
  }
  children.push(new Paragraph({
    style: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    spacing: { before: meta.status ? 120 : 1800, after: 300 },
    children: [new TextRun({ text: title, bold: true, size: 56, font: style.font, color: style.primary })],
  }));
  if (description) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 260 },
      children: [new TextRun({ text: description, size: 28, font: style.font, color: style.muted })],
    }));
  }
  const metaLines: string[] = [];
  if (meta.agent) {
    const parts = [meta.agent.name, meta.agent.model, meta.agent.runId ? `run ${meta.agent.runId}` : undefined].filter(Boolean);
    if (parts.length > 0) metaLines.push(`Agent: ${parts.join(' · ')}`);
  }
  if (meta.audience) metaLines.push(`Audience: ${meta.audience}`);
  if (meta.version) metaLines.push(`Version: ${meta.version}`);
  if (meta.generatedAt) metaLines.push(`Generated: ${meta.generatedAt}`);
  if (meta.confidence) metaLines.push(`Confidence: ${meta.confidence}`);
  for (const line of metaLines) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40, line: 240 },
      children: [new TextRun({ text: line, size: 18, font: style.font, color: style.muted })],
    }));
  }
  const tocHeadings = reportDoc.headings.filter((heading) => heading.depth === 2 || heading.depth === 3);
  if (tocHeadings.length >= 2) {
    children.push(new Paragraph({
      spacing: { after: 240 },
      border: { bottom: line(style.lineActive, 8) },
      children: [new TextRun({ text: 'Contents', bold: true, size: 36, font: style.font, color: style.primary })],
    }));
    children.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-3' }));
  }
  children.push(new Paragraph({ children: [new PageBreak()] }));

  const footnotes = indexFootnotes(reportDoc.mdast);
  const xrefs = indexXrefs(reportDoc.mdast);
  addSourceXrefs(xrefs, meta.sources);
  const ctx: DocxContext = { ...ctxTemplate, doc: reportDoc, footnotes, xrefs };
  children.push(...(await blockChildren(reportDoc.mdast.children as Nodes[], ctx)));
  if (footnotes.entries.length > 0) {
    children.push(new Paragraph({
      spacing: { before: 220, after: 100 },
      border: { bottom: line(style.lineActive, 4) },
      children: [textRun(ctx, 'Notes', { bold: true, color: style.primary, size: 21 })],
    }));
    for (const entry of footnotes.entries) {
      const definitionChildren = entry.node.children as Nodes[];
      for (let childIndex = 0; childIndex < definitionChildren.length; childIndex++) {
        const child = definitionChildren[childIndex];
        if (child.type === 'paragraph') {
          const runs = await inlineNodes(child.children as Nodes[], ctx, { size: 18, color: style.muted });
          if (childIndex === 0) runs.unshift(textRun(ctx, `[${entry.number}] `, { bold: true, size: 18, color: style.muted }));
          children.push(paragraph(runs, { indent: { left: 360, hanging: 360 }, spacing: { after: 60, line: 260 } }));
        } else {
          children.push(...(await blockChildren([child], ctx)));
        }
      }
    }
  }
  if (meta.sources?.length) {
    children.push(new Paragraph({
      spacing: { before: 220, after: 100 },
      border: { bottom: line(style.lineActive, 4) },
      children: [textRun(ctx, 'Sources', { bold: true, color: style.primary, size: 21 })],
    }));
    const numberedSources = meta.sources.some((source) => source.id);
    meta.sources.forEach((source, index) => {
      const label = [source.title || source.id || source.href || 'Source', source.href && source.title ? source.href : undefined].filter(Boolean).join(' — ');
      children.push(paragraph([textRun(ctx, `${numberedSources ? `[${index + 1}] ` : ''}${label}`, { size: 18, color: style.muted })], { spacing: { after: 60, line: 260 } }));
    });
  }

  const headingStyle = (level: number) => {
    const spec = headingSpec({ doc: reportDoc, rasterizer, contentWidth: 560, style }, level);
    return { run: { font: style.font, size: spec.run.size ?? 21, color: spec.run.color, bold: spec.run.bold } };
  };

  const wordDoc = new Document({
    creator: title,
    title,
    description: description || '',
    pageNumbers: estimatePageNumbers,
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: style.font, size: 21, color: style.secondary },
          paragraph: { spacing: { after: 140, line: 300 } },
        },
        heading1: headingStyle(1),
        heading2: headingStyle(2),
        heading3: headingStyle(3),
        heading4: headingStyle(4),
        heading5: headingStyle(5),
        heading6: headingStyle(6),
        title: { run: { font: style.font, color: style.primary, bold: true } },
      },
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 30 },
              children: [new TextRun({ text: reportFooterText(meta), size: 14, font: style.font, color: style.muted })],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ children: [PageNumber.CURRENT], size: 16, font: style.font, color: style.muted }),
                new TextRun({ text: ' / ', size: 16, font: style.font, color: style.muted }),
                new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, font: style.font, color: style.muted }),
              ],
            }),
          ],
        }),
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(wordDoc);
  writeFileSync(outPath, buffer);
}
