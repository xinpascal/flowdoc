import { writeFileSync } from 'node:fs';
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
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from 'docx';
import { estimatePageNumbers } from 'docx/layout';
import type { Blockquote, Code, Heading, Image, Link, List, ListItem, Nodes, Table as MdTable, TableCell as MdTableCell, TableRow as MdTableRow } from 'mdast';
import { localAssetPath } from './assets.js';
import { renderMermaid } from './mermaid.js';
import { Rasterizer } from './raster.js';
import type { ParsedDoc, SiteModel } from './types.js';

interface RunStyle {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
}

interface DocxContext {
  doc: ParsedDoc;
  rasterizer: Rasterizer;
  contentWidth: number;
}

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];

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

async function inlineNodes(nodes: Nodes[], ctx: DocxContext, style: RunStyle = {}): Promise<ParagraphChild[]> {
  const out: ParagraphChild[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'text': {
        const text = node.value;
        if (text) out.push(new TextRun({ text, bold: style.bold, italics: style.italics, strike: style.strike }));
        break;
      }
      case 'inlineCode':
        out.push(new TextRun({ text: node.value, font: 'Consolas', size: 19, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' } }));
        break;
      case 'inlineMath': {
        try {
          const image = await ctx.rasterizer.math((node as unknown as { value: string }).value, false);
          out.push(new ImageRun({ type: 'png', data: image.data, transformation: { width: Math.max(1, Math.round(image.width)), height: Math.max(1, Math.round(image.height)) } }));
        } catch {
          out.push(new TextRun({ text: (node as unknown as { value: string }).value, font: 'Consolas', italics: true }));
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
        const label = await inlineNodes(link.children as Nodes[], ctx, style);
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
            out.push(new TextRun({ text: `[${image.alt ?? image.url}]`, italics: true }));
          }
        } else {
          out.push(new TextRun({ text: `[${image.alt ?? image.url}]`, italics: true }));
        }
        break;
      }
      case 'html':
        if (node.value.trim()) out.push(new TextRun({ text: node.value.replace(/<[^>]+>/g, '') }));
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

async function blockChildren(nodes: Nodes[], ctx: DocxContext, listDepth = 0): Promise<(Paragraph | Table)[]> {
  const out: (Paragraph | Table)[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'paragraph': {
        out.push(paragraph(await inlineNodes(node.children as Nodes[], ctx)));
        break;
      }
      case 'heading': {
        const heading = node as Heading;
        const level = HEADINGS[Math.min(heading.depth, HEADINGS.length) - 1];
        out.push(new Paragraph({
          heading: level,
          spacing: { before: 240, after: 120 },
          children: await inlineNodes(heading.children as Nodes[], ctx),
        }));
        break;
      }
      case 'math': {
        try {
          const image = await ctx.rasterizer.math((node as unknown as { value: string }).value, true);
          out.push(paragraph([imageRun(image, 'Math equation', ctx.contentWidth)]));
        } catch {
          out.push(paragraph([new TextRun({ text: (node as unknown as { value: string }).value, font: 'Consolas', italics: true })]));
        }
        break;
      }
      case 'code': {
        const code = node as Code;
        if ((code.lang ?? '').trim().toLowerCase() === 'mermaid') {
          const result = renderMermaid(code.value);
          if (result.error) {
            out.push(paragraph([new TextRun({ text: `Mermaid render error: ${result.error}`, color: 'AF3029' })], { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F8F8F8' } }));
          } else {
            const png = await ctx.rasterizer.diagram(result.svg, result.width, result.height);
            out.push(paragraph([imageRun(png, 'Mermaid diagram', ctx.contentWidth)]));
          }
          break;
        }
        const lines = code.value.replace(/\n$/, '').split('\n').join('\n');
        out.push(new Paragraph({
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F5F5F5' },
          spacing: { after: 180 },
          indent: { left: 120, right: 120 },
          children: [new TextRun({ text: lines, font: 'Consolas', size: 18 })],
        }));
        break;
      }
      case 'blockquote': {
        for (const child of (node as Blockquote).children) {
          if (child.type === 'paragraph') {
            out.push(new Paragraph({
              indent: { left: 360 },
              border: { left: { color: 'D8D8D8', style: BorderStyle.SINGLE, size: 12, space: 8 } },
              spacing: { after: 140, line: 300 },
              children: await inlineNodes(child.children as Nodes[], ctx),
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
          const prefix = list.ordered ? `${(list.start ?? 1) + index}. ` : '• ';
          const lead = item.children[0];
          const firstChildren: ParagraphChild[] = [new TextRun({ text: prefix })];
          if (lead?.type === 'paragraph') {
            firstChildren.push(...(await inlineNodes(lead.children as Nodes[], ctx)));
          }
          const indent = { left: 360 + listDepth * 360, hanging: 220 };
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
            const children = await inlineNodes(cell.children as Nodes[], ctx);
            return new TableCell({
              shading: rowIndex === 0 ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' } : undefined,
              children: [new Paragraph({ children, alignment: alignment === 'center' ? AlignmentType.CENTER : alignment === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT })],
            });
          }));
          return new TableRow({ children: cells });
        }));
        out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: docxRows }));
        out.push(paragraph([new TextRun('')]));
        break;
      }
      case 'thematicBreak':
        out.push(new Paragraph({ border: { bottom: { color: 'D8D8D8', style: BorderStyle.SINGLE, size: 6, space: 1 } }, children: [] }));
        break;
      case 'image': {
        const image = node as Image;
        const path = localAssetPath(image.url, ctx.doc);
        if (path) {
          try {
            const file = await ctx.rasterizer.imageFile(path);
            out.push(paragraph([imageRun(file, image.alt ?? '', ctx.contentWidth)]));
          } catch {
            out.push(paragraph([new TextRun({ text: `[${image.alt ?? image.url}]`, italics: true })]));
          }
        } else {
          out.push(paragraph([new TextRun({ text: `[${image.alt ?? image.url}]`, italics: true })]));
        }
        break;
      }
      case 'html': {
        const text = node.value.replace(/<[^>]+>/g, '').trim();
        if (text) out.push(paragraph([new TextRun({ text })]));
        break;
      }
      default:
        if ('children' in node && Array.isArray(node.children)) out.push(...(await blockChildren(node.children as Nodes[], ctx, listDepth)));
    }
  }
  return out;
}

export async function buildDocx(site: SiteModel, rasterizer: Rasterizer, outPath: string): Promise<void> {
  // A4 with 1in margins; body width is about 6.27in, kept under 600px at 96dpi.
  const ctxTemplate = { rasterizer, contentWidth: 560 };
  const children: (Paragraph | Table | TableOfContents)[] = [];

  children.push(new Paragraph({
    style: HeadingLevel.TITLE,
    alignment: AlignmentType.CENTER,
    spacing: { before: 3000, after: 400 },
    children: [new TextRun({ text: site.title, bold: true, size: 56 })],
  }));
  const subtitle = site.home?.description || site.docs[0]?.description || '';
  if (subtitle) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [new TextRun({ text: subtitle, size: 28, color: '575653' })],
    }));
  }
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: 'Contents', bold: true, size: 36 })] }));
  children.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-3' }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  for (let index = 0; index < site.docs.length; index++) {
    const doc = site.docs[index];
    if (index > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
    const ctx: DocxContext = { ...ctxTemplate, doc };
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 160 },
      children: [new TextRun({ text: doc.title })],
    }));
    if (doc.description) {
      children.push(paragraph([new TextRun({ text: doc.description, size: 24, color: '575653' })], { spacing: { after: 260 } }));
    }
    children.push(...(await blockChildren(doc.mdast.children as Nodes[], ctx)));
  }

  const doc = new Document({
    creator: site.title,
    title: site.title,
    description: subtitle,
    pageNumbers: estimatePageNumbers,
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font: 'Arial', size: 21 },
          paragraph: { spacing: { after: 140, line: 300 } },
        },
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
              new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '878580' }),
              new TextRun({ text: ' / ', size: 16, color: '878580' }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '878580' }),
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
