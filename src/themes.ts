import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, resolve } from 'node:path';

export interface ThemeSyntax {
  red: string;
  orange: string;
  yellow: string;
  green: string;
  cyan: string;
  blue: string;
  purple: string;
  magenta: string;
  muted: string;
  comment: string;
}

export interface ThemeDiagram {
  bg: string;
  fg: string;
  fgOnLight: string;
  fgOnDark: string;
  muted: string;
  line: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  critical: string;
  series: string[];
  divider: string;
  cardBorder: string;
}

export interface ThemePalette {
  ink: string;
  panel: string;
  line: string;
  lineHover: string;
  lineActive: string;
  faint: string;
  muted: string;
  /** Primary foreground: titles and headings. */
  foreground: string;
  /** Secondary foreground: body text and other content. */
  foregroundSecondary: string;
  accent: string;
  selection: string;
  syntax: ThemeSyntax;
  diagram: ThemeDiagram;
}

export interface ThemeFontFile {
  family: string;
  /** Original file path or data URL; local files are inlined as data URLs when the theme is loaded. */
  src: string;
  weight?: string;
  style?: string;
}

export interface Theme {
  name: string;
  fontSans?: string;
  fontMono?: string;
  fontFiles?: ThemeFontFile[];
  light: ThemePalette;
  dark: ThemePalette;
}

const syntax = (
  red: string,
  orange: string,
  yellow: string,
  green: string,
  cyan: string,
  blue: string,
  purple: string,
  magenta: string,
  muted: string,
  comment: string
): ThemeSyntax => ({ red, orange, yellow, green, cyan, blue, purple, magenta, muted, comment });

const diagram = (
  bg: string,
  fg: string,
  muted: string,
  line: string,
  surface: string,
  surfaceAlt: string,
  border: string,
  accent: string,
  critical: string,
  series: string[],
  divider: string,
  cardBorder: string
): ThemeDiagram => ({
  bg,
  fg,
  fgOnLight: '#1f1f1f',
  fgOnDark: '#ffffff',
  muted,
  line,
  surface,
  surfaceAlt,
  border,
  accent,
  critical,
  series,
  divider,
  cardBorder,
});

const FLEXOKI: Theme = {
  name: 'flexoki',
  light: {
    ink: '#ffffff',
    panel: '#fafafa',
    line: '#efefef',
    lineHover: '#e7e7e7',
    lineActive: '#d8d8d8',
    faint: '#a8a8a8',
    muted: '#6e6e6e',
    foregroundSecondary: '#1f1f1f',
    foreground: '#100f0f',
    accent: '#205ea6',
    selection: 'rgb(16 15 15 / 12%)',
    syntax: syntax('#af3029', '#bc5215', '#ad8301', '#66800b', '#24837b', '#205ea6', '#5e409d', '#a02f6f', '#a8a8a8', '#6e6e6e'),
    diagram: diagram(
      '#ffffff', '#1f1f1f', '#6e6e6e', '#5a5a5a', '#fafafa', '#f4f4f4', '#1f1f1f', '#205ea6', '#af3029',
      ['#d14d41', '#da702c', '#d0a215', '#879a39', '#3aa99f', '#4385be', '#8b7ec8', '#ce5d97'], '#dcdcdc', '#ebe6e7'
    ),
  },
  dark: {
    ink: '#100f0f',
    panel: '#1c1b1a',
    line: '#282726',
    lineHover: '#343331',
    lineActive: '#403e3c',
    faint: '#575653',
    muted: '#878580',
    foregroundSecondary: '#d4d4d4',
    foreground: '#cecdc3',
    accent: '#4385be',
    selection: 'rgb(255 252 240 / 15%)',
    syntax: syntax('#e8705f', '#ec8b49', '#dfb431', '#a0af54', '#5abdac', '#66a0c8', '#a699d0', '#e47da8', '#9f9d96', '#6f6e69'),
    diagram: diagram(
      '#1c1b1a', '#d4d4d4', '#878580', '#878580', '#282726', '#343331', '#6f6e69', '#4385be', '#d14d41',
      ['#d14d41', '#da702c', '#d0a215', '#879a39', '#3aa99f', '#4385be', '#8b7ec8', '#ce5d97'], '#403e3c', '#222120'
    ),
  },
};

const MATERIAL_SYNTAX_LIGHT = syntax('#D32F2F', '#F57C00', '#F9A825', '#388E3C', '#0097A7', '#1976D2', '#7B1FA2', '#C2185B', '#9E9E9E', '#757575');
const MATERIAL_SYNTAX_DARK = syntax('#E57373', '#FFB74D', '#FFF176', '#81C784', '#4DD0E1', '#64B5F6', '#BA68C8', '#F06292', '#9E9E9E', '#757575');
const MATERIAL_SERIES_LIGHT = ['#1E88E5', '#00897B', '#F4511E', '#43A047', '#8E24AA', '#D81B60', '#FB8C00', '#3949AB'];
const MATERIAL_SERIES_DARK = ['#64B5F6', '#4DB6AC', '#FF8A65', '#81C784', '#BA68C8', '#F06292', '#FFD54F', '#7986CB'];

interface MaterialColors {
  id: string;
  lightForeground: string;
  lightAccent: string;
  darkForeground: string;
  darkAccent: string;
}

function materialTheme(c: MaterialColors): Theme {
  return {
    name: c.id,
    light: {
      ink: '#ffffff',
      panel: '#f5f5f5',
      line: '#eeeeee',
      lineHover: '#e0e0e0',
      lineActive: '#bdbdbd',
      faint: '#9e9e9e',
      muted: '#757575',
      foreground: c.lightForeground,
      foregroundSecondary: '#1f1f1f',
      accent: c.lightAccent,
      selection: 'rgb(31 31 31 / 12%)',
      syntax: MATERIAL_SYNTAX_LIGHT,
      diagram: diagram(
        '#ffffff', '#1f1f1f', '#757575', '#616161', '#f5f5f5', '#eeeeee', '#1f1f1f', c.lightAccent,
        '#D32F2F', MATERIAL_SERIES_LIGHT, '#e0e0e0', '#eeeeee'
      ),
    },
    dark: {
      ink: '#121212',
      panel: '#1e1e1e',
      line: '#2c2c2c',
      lineHover: '#383838',
      lineActive: '#4a4a4a',
      faint: '#757575',
      muted: '#9e9e9e',
      foreground: c.darkForeground,
      foregroundSecondary: '#d4d4d4',
      accent: c.darkAccent,
      selection: 'rgb(255 255 255 / 16%)',
      syntax: MATERIAL_SYNTAX_DARK,
      diagram: diagram(
        '#1e1e1e', '#d4d4d4', '#9e9e9e', '#9e9e9e', '#2c2c2c', '#383838', '#d4d4d4', c.darkAccent,
        '#E57373', MATERIAL_SERIES_DARK, '#383838', '#2c2c2c'
      ),
    },
  };
}

const MATERIAL_BLUE = materialTheme({
  id: 'material-blue',
  lightForeground: '#1565C0',
  lightAccent: '#1E88E5',
  darkForeground: '#64B5F6',
  darkAccent: '#42A5F5',
});

const MATERIAL_INDIGO = materialTheme({
  id: 'material-indigo',
  lightForeground: '#303F9F',
  lightAccent: '#3949AB',
  darkForeground: '#7986CB',
  darkAccent: '#5C6BC0',
});

const MATERIAL_GREEN = materialTheme({
  id: 'material-green',
  lightForeground: '#388E3C',
  lightAccent: '#43A047',
  darkForeground: '#81C784',
  darkAccent: '#66BB6A',
});

const CLASSIC_SERIF: Theme = {
  name: 'classic-serif',
  fontSans: '"Times New Roman", Times, Georgia, serif',
  fontMono: '"Courier New", Courier, monospace',
  light: {
    ink: '#fffefa',
    panel: '#f6f4ee',
    line: '#ece9e1',
    lineHover: '#e2dfd6',
    lineActive: '#d2cec4',
    faint: '#a8a59e',
    muted: '#6e6b65',
    foreground: '#1c1b1a',
    foregroundSecondary: '#1f1f1f',
    accent: '#205ea6',
    selection: 'rgb(16 15 15 / 12%)',
    syntax: syntax('#af3029', '#bc5215', '#ad8301', '#66800b', '#24837b', '#205ea6', '#5e409d', '#a02f6f', '#a8a59e', '#6e6b65'),
    diagram: diagram(
      '#ffffff', '#1f1f1f', '#6e6b65', '#5a5a5a', '#f6f4ee', '#ece9e1', '#1f1f1f', '#205ea6', '#af3029',
      ['#af3029', '#bc5215', '#ad8301', '#66800b', '#24837b', '#205ea6', '#5e409d', '#a02f6f'], '#dcd8ce', '#ece9e1'
    ),
  },
  dark: {
    ink: '#100f0f',
    panel: '#1c1b1a',
    line: '#282726',
    lineHover: '#343331',
    lineActive: '#403e3c',
    faint: '#575653',
    muted: '#878580',
    foreground: '#e8e3d8',
    foregroundSecondary: '#d4d4d4',
    accent: '#66a0c8',
    selection: 'rgb(255 252 240 / 15%)',
    syntax: syntax('#e8705f', '#ec8b49', '#dfb431', '#a0af54', '#5abdac', '#66a0c8', '#a699d0', '#e47da8', '#9f9d96', '#6f6e69'),
    diagram: diagram(
      '#1c1b1a', '#d4d4d4', '#878580', '#878580', '#282726', '#343331', '#6f6e69', '#66a0c8', '#d14d41',
      ['#d14d41', '#da702c', '#d0a215', '#879a39', '#3aa99f', '#4385be', '#8b7ec8', '#ce5d97'], '#403e3c', '#222120'
    ),
  },
};

const MATERIAL_DEEP_ORANGE = materialTheme({
  id: 'material-deep-orange',
  lightForeground: '#E64A19',
  lightAccent: '#F4511E',
  darkForeground: '#FF8A65',
  darkAccent: '#FF7043',
});

const MATERIAL_PINK = materialTheme({
  id: 'material-pink',
  lightForeground: '#C2185B',
  lightAccent: '#D81B60',
  darkForeground: '#F06292',
  darkAccent: '#EC407A',
});

const MATERIAL_PURPLE = materialTheme({
  id: 'material-purple',
  lightForeground: '#7B1FA2',
  lightAccent: '#8E24AA',
  darkForeground: '#BA68C8',
  darkAccent: '#AB47BC',
});

export const PRESETS: Record<string, Theme> = {
  flexoki: FLEXOKI,
  'classic-serif': CLASSIC_SERIF,
  'material-blue': MATERIAL_BLUE,
  'material-indigo': MATERIAL_INDIGO,
  'material-green': MATERIAL_GREEN,
  'material-deep-orange': MATERIAL_DEEP_ORANGE,
  'material-pink': MATERIAL_PINK,
  'material-purple': MATERIAL_PURPLE,
};

export const PRESET_NAMES = Object.keys(PRESETS);

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

const FONT_MIME: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

const PALETTE_KEYS = ['ink', 'panel', 'line', 'lineHover', 'lineActive', 'faint', 'muted', 'foreground', 'foregroundSecondary', 'accent', 'selection'] as const;
const PALETTE_ALIASES: Record<string, string> = { body: 'foregroundSecondary', paper: 'foreground' };
const SYNTAX_KEYS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'magenta', 'muted', 'comment'] as const;
const DIAGRAM_KEYS = ['bg', 'fg', 'fgOnLight', 'fgOnDark', 'muted', 'line', 'surface', 'surfaceAlt', 'border', 'accent', 'critical', 'divider', 'cardBorder'] as const;

function stringField(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`Theme ${label} must be a non-empty string.`);
  return value.trim();
}

function parseFontFiles(value: unknown, baseDir: string): ThemeFontFile[] {
  if (!Array.isArray(value)) throw new Error('Theme fontFiles must be an array.');
  return value.map((item, index) => {
    const label = `fontFiles[${index}]`;
    if (!isRecord(item)) throw new Error(`Theme ${label} must be an object.`);
    for (const key of Object.keys(item)) {
      if (!['family', 'src', 'weight', 'style'].includes(key)) throw new Error(`Unknown theme option "${label}.${key}".`);
    }
    const family = stringField(item.family, `${label}.family`);
    const rawSrc = stringField(item.src, `${label}.src`);
    let src: string;
    if (rawSrc.startsWith('data:')) {
      src = rawSrc;
    } else {
      const path = isAbsolute(rawSrc) ? rawSrc : resolve(baseDir, rawSrc);
      if (!existsSync(path)) throw new Error(`Theme font file not found: ${rawSrc}`);
      const extension = extname(path).toLowerCase();
      const mime = FONT_MIME[extension];
      if (!mime) throw new Error(`Unsupported theme font format "${extension || rawSrc}". Use .woff2, .woff, .ttf, or .otf.`);
      src = `data:${mime};base64,${readFileSync(path).toString('base64')}`;
    }
    const weight = item.weight === undefined ? undefined : typeof item.weight === 'number' ? String(item.weight) : stringField(item.weight, `${label}.weight`);
    const style = item.style === undefined ? undefined : stringField(item.style, `${label}.style`);
    return { family, src, ...(weight ? { weight } : {}), ...(style ? { style } : {}) };
  });
}

function applyPaletteOverrides(base: ThemePalette, override: unknown, label: string): ThemePalette {
  if (override === undefined) return base;
  if (!isRecord(override)) throw new Error(`${label} must be an object.`);
  const out = clone(base);
  for (const [key, value] of Object.entries(override)) {
    const normalized = PALETTE_ALIASES[key] ?? key;
    if ((PALETTE_KEYS as readonly string[]).includes(normalized)) {
      (out as unknown as Record<string, string>)[normalized] = stringField(value, `${label}.${key}`);
    } else if (key === 'syntax') {
      if (!isRecord(value)) throw new Error(`${label}.syntax must be an object.`);
      for (const [name, color] of Object.entries(value)) {
        if (!(SYNTAX_KEYS as readonly string[]).includes(name)) throw new Error(`Unknown theme token "${label}.syntax.${name}".`);
        out.syntax[name as keyof ThemeSyntax] = stringField(color, `${label}.syntax.${name}`);
      }
    } else if (key === 'diagram') {
      if (!isRecord(value)) throw new Error(`${label}.diagram must be an object.`);
      for (const [name, token] of Object.entries(value)) {
        if (name === 'series') {
          if (!Array.isArray(token) || token.length !== 8) throw new Error(`${label}.diagram.series must be an array of 8 colors.`);
          out.diagram.series = token.map((color, index) => stringField(color, `${label}.diagram.series[${index}]`));
        } else if ((DIAGRAM_KEYS as readonly string[]).includes(name)) {
          (out.diagram as unknown as Record<string, string>)[name] = stringField(token, `${label}.diagram.${name}`);
        } else {
          throw new Error(`Unknown theme token "${label}.diagram.${name}".`);
        }
      }
    } else {
      throw new Error(`Unknown theme token "${label}.${key}".`);
    }
  }
  return out;
}

function readThemeObject(spec: unknown, baseDir: string, seen: Set<string>): Theme {
  if (typeof spec === 'string') {
    const name = spec.trim();
    if (PRESETS[name]) return clone(PRESETS[name]);
    const path = isAbsolute(name) ? name : resolve(baseDir, name);
    if (!existsSync(path)) {
      throw new Error(`Unknown theme "${name}". Presets: ${PRESET_NAMES.join(', ')}. Or provide a path to a JSON theme file.`);
    }
    if (seen.has(path)) throw new Error(`Theme file "${path}" extends itself.`);
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      throw new Error(`Unable to read theme file "${path}": ${(error as Error).message}`);
    }
    if (!isRecord(parsed)) throw new Error(`Theme file "${path}" must contain a JSON object.`);
    const next = new Set(seen);
    next.add(path);
    return mergeThemeObject(parsed, dirname(path), next);
  }
  if (!isRecord(spec)) throw new Error('Theme must be a preset name, a theme file path, or an object.');
  return mergeThemeObject(spec, baseDir, seen);
}

function mergeThemeObject(obj: Record<string, unknown>, baseDir: string, seen: Set<string>): Theme {
  for (const key of Object.keys(obj)) {
    if (!['extends', 'name', 'fontSans', 'fontMono', 'fontFiles', 'light', 'dark'].includes(key)) throw new Error(`Unknown theme option "${key}".`);
  }
  const base = typeof obj.extends === 'string' ? readThemeObject(obj.extends, baseDir, seen) : clone(PRESETS.flexoki);
  base.name = obj.name !== undefined ? stringField(obj.name, 'name') : 'custom';
  if (obj.fontSans !== undefined) base.fontSans = stringField(obj.fontSans, 'fontSans');
  if (obj.fontMono !== undefined) base.fontMono = stringField(obj.fontMono, 'fontMono');
  if (obj.fontFiles !== undefined) base.fontFiles = parseFontFiles(obj.fontFiles, baseDir);
  base.light = applyPaletteOverrides(base.light, obj.light, 'theme.light');
  base.dark = applyPaletteOverrides(base.dark, obj.dark, 'theme.dark');
  return base;
}

export function resolveTheme(spec: unknown, baseDir = process.cwd()): Theme {
  if (spec === undefined || spec === null || spec === '') return clone(PRESETS.flexoki);
  return readThemeObject(spec, baseDir, new Set());
}

const paletteCss = (palette: ThemePalette, indent = '  '): string => {
  const lines = [
    `--ink: ${palette.ink};`,
    `--panel: ${palette.panel};`,
    `--line: ${palette.line};`,
    `--line-hover: ${palette.lineHover};`,
    `--line-active: ${palette.lineActive};`,
    `--faint: ${palette.faint};`,
    `--muted: ${palette.muted};`,
    `--fg-primary: ${palette.foreground};`,
    `--fg-secondary: ${palette.foregroundSecondary};`,
    `--accent: ${palette.accent};`,
    `--selection-background: ${palette.selection};`,
    `--syntax-red: ${palette.syntax.red};`,
    `--syntax-orange: ${palette.syntax.orange};`,
    `--syntax-yellow: ${palette.syntax.yellow};`,
    `--syntax-green: ${palette.syntax.green};`,
    `--syntax-cyan: ${palette.syntax.cyan};`,
    `--syntax-blue: ${palette.syntax.blue};`,
    `--syntax-purple: ${palette.syntax.purple};`,
    `--syntax-magenta: ${palette.syntax.magenta};`,
    `--syntax-muted: ${palette.syntax.muted};`,
    `--syntax-comment: ${palette.syntax.comment};`,
  ];
  return lines.map((line) => `${indent}${line}`).join('\n');
};

const diagramCss = (palette: ThemePalette, indent = '  '): string => {
  const d = palette.diagram;
  const lines = [
    '--pele-font: var(--font-sans);',
    '--pele-font-mono: var(--font-mono);',
    '--pele-radius: 4px;',
    `--pele-bg: ${d.bg};`,
    `--pele-fg: ${d.fg};`,
    `--pele-fg-on-light: ${d.fgOnLight};`,
    `--pele-fg-on-dark: ${d.fgOnDark};`,
    `--pele-muted: ${d.muted};`,
    `--pele-line: ${d.line};`,
    `--pele-surface: ${d.surface};`,
    `--pele-surface-alt: ${d.surfaceAlt};`,
    `--pele-border: ${d.border};`,
    `--pele-accent: ${d.accent};`,
    `--pele-critical: ${d.critical};`,
    ...d.series.map((color, index) => `--pele-series-${index + 1}: ${color};`),
    `--diagram-divider: ${d.divider};`,
    `--diagram-card-border: ${d.cardBorder};`,
  ];
  return lines.map((line) => `${indent}${line}`).join('\n');
};

function cssString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function fontFaceCss(theme: Theme): string {
  if (!theme.fontFiles || theme.fontFiles.length === 0) return '';
  return theme.fontFiles
    .map((font) => {
      const weight = font.weight ? `  font-weight: ${font.weight};\n` : '';
      const style = font.style ? `  font-style: ${font.style};\n` : '';
      return `@font-face {\n  font-family: "${cssString(font.family)}";\n  src: url("${font.src}");\n${weight}${style}  font-display: swap;\n}\n`;
    })
    .join('');
}

export function themeCss(theme: Theme): string {
  const fonts = [
    theme.fontSans ? `  --font-sans: ${theme.fontSans};` : '',
    theme.fontMono ? `  --font-mono: ${theme.fontMono};` : '',
  ].filter(Boolean);
  return `${fontFaceCss(theme)}${fonts.length > 0 ? `:root {\n${fonts.join('\n')}\n}\n` : ''}html[data-theme="light"] {
  color-scheme: light;
${paletteCss(theme.light)}
}
html[data-theme="dark"] {
  color-scheme: dark;
${paletteCss(theme.dark)}
}
[data-pele-theme="light"], [data-pele-theme="auto"] {
${diagramCss(theme.light)}
}
[data-pele-theme="dark"], html[data-theme="dark"] [data-pele-theme="auto"] {
${diagramCss(theme.dark)}
}
`;
}

export interface ThemeEntry {
  id: string;
  label: string;
  theme: Theme;
}

export interface ResolvedSiteThemes {
  entries: ThemeEntry[];
  defaultId: string;
}

const PRESET_LABELS: Record<string, string> = {
  flexoki: 'Flexoki',
  'material-blue': 'Material Blue',
  'material-indigo': 'Material Indigo',
  'material-green': 'Material Green',
  'classic-serif': 'Classic Serif',
  'material-deep-orange': 'Material Deep Orange',
  'material-pink': 'Material Pink',
  'material-purple': 'Material Purple',
};

function isPresetName(spec: unknown): spec is string {
  return typeof spec === 'string' && Object.prototype.hasOwnProperty.call(PRESETS, spec.trim());
}

function themeSlug(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || 'theme';
}

export function resolveSiteThemes(
  configTheme: unknown,
  overrideTheme: string | undefined,
  inputDir: string,
  overrideDir = process.cwd()
): ResolvedSiteThemes {
  const entries: ThemeEntry[] = PRESET_NAMES.map((name) => ({
    id: name,
    label: PRESET_LABELS[name] ?? name,
    theme: clone(PRESETS[name]),
  }));
  const used = new Set(entries.map((entry) => entry.id));
  const addCustom = (spec: unknown, baseDir: string): string => {
    const theme = resolveTheme(spec, baseDir);
    let id = themeSlug(theme.name);
    if (used.has(id)) {
      let suffix = 2;
      while (used.has(`${id}-${suffix}`)) suffix++;
      id = `${id}-${suffix}`;
    }
    used.add(id);
    entries.push({ id, label: theme.name, theme });
    return id;
  };

  let defaultId = 'flexoki';
  let customId: string | undefined;
  if (configTheme !== undefined && configTheme !== null && configTheme !== '' && !isPresetName(configTheme)) {
    customId = addCustom(configTheme, inputDir);
  }
  if (isPresetName(configTheme)) defaultId = configTheme.trim();
  else if (customId !== undefined) defaultId = customId;

  if (overrideTheme !== undefined) {
    if (isPresetName(overrideTheme)) defaultId = overrideTheme.trim();
    else defaultId = addCustom(overrideTheme, overrideDir);
  }
  return { entries, defaultId };
}

const scopedPaletteCss = (palette: ThemePalette, indent = '  '): string => paletteCss(palette, indent);

function themeBlockCss(entry: ThemeEntry): string {
  const { id, theme } = entry;
  const fonts = [
    theme.fontSans ? `  --font-sans: ${theme.fontSans};` : '',
    theme.fontMono ? `  --font-mono: ${theme.fontMono};` : '',
  ].filter(Boolean);
  return `${fontFaceCss(theme)}${fonts.length > 0 ? `html[data-theme-preset="${id}"] {\n${fonts.join('\n')}\n}\n` : ''}html[data-theme-preset="${id}"][data-theme="light"] {\n  color-scheme: light;\n${scopedPaletteCss(theme.light)}\n}
html[data-theme-preset="${id}"][data-theme="dark"] {\n  color-scheme: dark;\n${scopedPaletteCss(theme.dark)}\n}
html[data-theme-preset="${id}"][data-theme="light"] [data-pele-theme="auto"],
html[data-theme-preset="${id}"] [data-pele-theme="light"] {\n${diagramCss(theme.light)}\n}
html[data-theme-preset="${id}"][data-theme="dark"] [data-pele-theme="auto"],
html[data-theme-preset="${id}"] [data-pele-theme="dark"] {\n${diagramCss(theme.dark)}\n}
html[data-theme="light"] .theme-dot[data-theme-option="${id}"] { --dot-bg: ${theme.light.foreground}; }
html[data-theme="dark"] .theme-dot[data-theme-option="${id}"] { --dot-bg: ${theme.dark.foreground}; }
`;
}

export function themeCatalogCss(entries: ThemeEntry[]): string {
  return entries.map(themeBlockCss).join('\n');
}
