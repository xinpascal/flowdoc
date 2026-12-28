export { addRegistryBlock, getRegistryBlock, listRegistryBlocks, type AddBlockOptions, type AddBlockResult, type RegistryBlock, type RegistryBlockAttribute } from './blockRegistry.js';
export { buildProject, type BuildResult } from './build.js';
export { checkInput, type CheckResult, type Diagnostic, type DiagnosticSeverity } from './check.js';
export { diffReports, renderDiffHtml, renderDiffText, type DiffHtmlOptions, type DiffHunk, type DiffLine, type MetadataChange, type ReportDiff } from './diff.js';
export {
  getBlockPlugin,
  registerBlockPlugin,
  unregisterBlockPlugin,
  type BlockPlugin,
  type PluginBlockContext,
} from './extensions.js';
export { escapeHtml, renderMarkdownHtml, renderPageHtml, type RenderOptions } from './html.js';
export { getTemplate, initProject, listTemplates, type InitOptions, type InitResult, type TemplateDetails, type TemplateFile, type TemplateInfo } from './init.js';
export { parseDocFile, splitFrontmatter, type ParseDocOptions } from './markdown.js';
export { loadBlockPlugins, type LoadedPluginResult } from './plugins.js';
export { DEFAULT_REDACT_PLACEHOLDER, applyRedaction, redactData, validateRedactPatterns } from './redact.js';
export {
  buildReport,
  printReportHtml,
  type ReportBuildOptions,
  type ReportBuildResult,
  type ReportFormat,
  type ReportManifest,
  type ReportOutput,
} from './report.js';
export { parseReportMetadata, reportFooterText, type ReportAgent, type ReportMetadata, type ReportSource } from './reportMeta.js';
export { isSafeImageUrl, isSafeLinkUrl, inspectRawHtml, sanitizeRawHtml, type RawHtmlIssue } from './sanitize.js';
export { getFlowdocSkillDirectory, installFlowdocSkill, listFlowdocSkillFiles, readFlowdocSkill, type InstallSkillOptions, type InstallSkillResult } from './skill.js';
export {
  buildSlides,
  renderSlidesHtml,
  type RenderSlidesOptions,
  type SlidesBuildOptions,
  type SlidesBuildResult,
  type SlidesFormat,
  type SlidesOutput,
} from './slides.js';
export type { BuildOptions, HeadingInfo, ParsedDoc, SiteModel } from './types.js';
export { resolveSiteThemes, themeCss, type ResolvedSiteThemes, type Theme, type ThemeEntry } from './themes.js';
export { VERSION } from './version.js';

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkInput as checkInputImpl } from './check.js';
import type { CheckResult as CheckResultType } from './check.js';
import { buildReport as buildReportImpl, type ReportBuildOptions as ReportOptions } from './report.js';
import type { ReportBuildResult as ReportResult } from './report.js';
import { buildSlides as buildSlidesImpl, type SlidesBuildOptions as SlidesOptions } from './slides.js';
import type { SlidesBuildResult as SlidesResult } from './slides.js';

export type MarkdownInput = string | { markdown: string };

function createTempMarkdown(markdown: string): { dir: string; path: string } {
  const dir = mkdtempSync(join(tmpdir(), 'flowdoc-api-'));
  const path = join(dir, 'report.md');
  writeFileSync(path, markdown);
  return { dir, path };
}

export async function renderReport(input: MarkdownInput, options: Omit<ReportOptions, 'input'> = {}): Promise<ReportResult> {
  if (typeof input === 'string') return buildReportImpl({ input, ...options });
  const temp = createTempMarkdown(input.markdown);
  try {
    return await buildReportImpl({ input: temp.path, ...options });
  } finally {
    rmSync(temp.dir, { recursive: true, force: true });
  }
}

export function checkReport(input: MarkdownInput, options: { allowRawHtml?: boolean; assetRoot?: string; strict?: boolean } = {}): CheckResultType {
  if (typeof input === 'string') return checkInputImpl(input, options);
  const temp = createTempMarkdown(input.markdown);
  try {
    return checkInputImpl(temp.path, options);
  } finally {
    rmSync(temp.dir, { recursive: true, force: true });
  }
}

export async function renderSlides(input: MarkdownInput, options: Omit<SlidesOptions, 'input'> = {}): Promise<SlidesResult> {
  if (typeof input === 'string') return buildSlidesImpl({ input, ...options });
  const temp = createTempMarkdown(input.markdown);
  try {
    return await buildSlidesImpl({ input: temp.path, ...options });
  } finally {
    rmSync(temp.dir, { recursive: true, force: true });
  }
}
