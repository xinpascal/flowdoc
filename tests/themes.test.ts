import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildProject } from '../src/build.js';
import { PRESET_NAMES, resolveSiteThemes, resolveTheme, themeCatalogCss, themeCss } from '../src/themes.js';

const temp = mkdtempSync(join(tmpdir(), 'flowdoc-theme-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe('themes', () => {
  it('ships presets with distinct light and dark palettes', () => {
    expect(PRESET_NAMES).toEqual(['flexoki', 'classic-serif', 'material-blue', 'material-indigo', 'material-green', 'material-deep-orange', 'material-pink', 'material-purple']);
    for (const name of PRESET_NAMES) {
      const theme = resolveTheme(name);
      expect(theme.light.ink, name).not.toBe(theme.dark.ink);
      expect(theme.light.diagram.series, name).toHaveLength(8);
      expect(theme.dark.diagram.series, name).toHaveLength(8);
      const css = themeCss(theme);
      expect(css).toContain('html[data-theme="light"]');
      expect(css).toContain('html[data-theme="dark"]');
      expect(css).toContain('[data-pele-theme="light"], [data-pele-theme="auto"]');
      expect(css).toContain('html[data-theme="dark"] [data-pele-theme="auto"]');
      expect(css).toContain(`--pele-border: ${theme.light.diagram.border};`);
      expect(css).toContain(`--pele-border: ${theme.dark.diagram.border};`);
      expect(css).toContain('--diagram-card-border:');
      expect(theme.light.diagram.fg, name).toBe(theme.light.foregroundSecondary);
      if (name === 'classic-serif') {
        expect(theme.fontSans).toContain('Times New Roman');
        expect(theme.fontMono).toContain('Courier New');
        expect(theme.light.foreground).toBe('#1c1b1a');
        expect(css).toContain('--font-sans: "Times New Roman", Times, Georgia, serif;');
      }
      expect(theme.dark.diagram.fg, name).toBe(theme.dark.foregroundSecondary);
      if (name.startsWith('material-')) {
        expect(theme.light.panel, name).toBe('#f5f5f5');
        expect(theme.light.line, name).toBe('#eeeeee');
        expect(theme.light.lineHover, name).toBe('#e0e0e0');
        expect(theme.light.lineActive, name).toBe('#bdbdbd');
        expect(theme.dark.panel, name).toBe('#1e1e1e');
        expect(theme.dark.line, name).toBe('#2c2c2c');
        expect(theme.light.diagram.border, name).toBe('#1f1f1f');
        expect(theme.light.diagram.line, name).toBe('#616161');
        expect(theme.light.diagram.surface, name).toBe('#f5f5f5');
        expect(theme.dark.diagram.border, name).toBe('#d4d4d4');
        expect(theme.dark.diagram.line, name).toBe('#9e9e9e');
      }
    }
  });

  it('defaults to flexoki', () => {
    expect(resolveTheme(undefined).name).toBe('flexoki');
  });

  it('merges custom overrides over a preset in both themes', () => {
    const blue = resolveTheme('material-blue');
    const custom = resolveTheme({
      extends: 'material-blue',
      name: 'my-blue',
      fontSans: 'Georgia, serif',
      light: {
        accent: '#ff0000',
        syntax: { red: '#ee0000' },
        diagram: { border: '#111111', series: ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888'] },
      },
      dark: { accent: '#00ff00' },
    });
    expect(custom.name).toBe('my-blue');
    expect(custom.fontSans).toBe('Georgia, serif');
    expect(custom.light.accent).toBe('#ff0000');
    expect(custom.light.panel).toBe(blue.light.panel);
    expect(custom.light.syntax.red).toBe('#ee0000');
    expect(custom.light.syntax.blue).toBe(blue.light.syntax.blue);
    expect(custom.light.diagram.border).toBe('#111111');
    expect(custom.light.diagram.series[0]).toBe('#111111');
    expect(custom.dark.accent).toBe('#00ff00');
    expect(custom.dark.panel).toBe(blue.dark.panel);
    const css = themeCss(custom);
    expect(css).toContain('--font-sans: Georgia, serif;');
    expect(css).toContain('--accent: #ff0000;');
    expect(css).toContain('--accent: #00ff00;');
  });

  it('separates primary and secondary foregrounds and uses the primary one for theme dots', () => {
    const teal = resolveTheme('material-green');
    expect(teal.light.foreground).toBe('#388E3C');
    expect(teal.light.foregroundSecondary).toBe('#1f1f1f');
    expect(teal.dark.foreground).toBe('#81C784');
    expect(teal.dark.foregroundSecondary).toBe('#d4d4d4');
    const custom = resolveTheme({
      light: { foreground: '#112233', foregroundSecondary: '#445566' },
      dark: { paper: '#aabbcc', body: '#ddeeff' },
    });
    expect(custom.light.foreground).toBe('#112233');
    expect(custom.light.foregroundSecondary).toBe('#445566');
    expect(custom.dark.foreground).toBe('#aabbcc');
    expect(custom.dark.foregroundSecondary).toBe('#ddeeff');
    const css = themeCatalogCss(resolveSiteThemes('flexoki', undefined, temp).entries);
    expect(css).toContain('--fg-primary: #100f0f;');
    expect(css).toContain('--fg-secondary: #1f1f1f;');
    expect(css).toContain('--dot-bg: #100f0f;');
    const tealDot = themeCatalogCss(resolveSiteThemes('material-green', undefined, temp).entries);
    expect(tealDot).toContain('--dot-bg: #388E3C;');
  });

  it('loads a theme file and reports invalid themes', () => {
    const file = join(temp, 'theme.json');
    writeFileSync(file, JSON.stringify({ extends: 'classic-serif', light: { accent: '#123456' } }));
    const theme = resolveTheme('./theme.json', temp);
    expect(theme.light.accent).toBe('#123456');
    expect(theme.dark.accent).toBe(resolveTheme('classic-serif').dark.accent);
    expect(() => resolveTheme('missing-theme', temp)).toThrow(/Unknown theme/);
    expect(() => resolveTheme({ light: { nope: '#fff' } }, temp)).toThrow(/Unknown theme token/);
    expect(() => resolveTheme({ light: { diagram: { series: ['#fff'] } } }, temp)).toThrow(/array of 8/);
  });

  it('bundles all presets plus a custom theme and picks the configured default', () => {
    const presetCatalog = resolveSiteThemes('material-blue', undefined, temp);
    expect(presetCatalog.defaultId).toBe('material-blue');
    expect(presetCatalog.entries.map((entry) => entry.id)).toEqual(expect.arrayContaining(PRESET_NAMES));
    const presetCss = themeCatalogCss(presetCatalog.entries);
    expect(presetCss).toContain('.theme-dot[data-theme-option="flexoki"]');
    expect(presetCss).toContain('--dot-bg: #100f0f;');
    for (const name of PRESET_NAMES) {
      expect(presetCss).toContain(`html[data-theme-preset="${name}"][data-theme="light"]`);
      expect(presetCss).toContain(`html[data-theme-preset="${name}"][data-theme="dark"]`);
    }

    const customCatalog = resolveSiteThemes(
      { extends: 'classic-serif', name: 'My Brand', light: { accent: '#abcdef' } },
      undefined,
      temp
    );
    expect(customCatalog.defaultId).toBe('my-brand');
    expect(customCatalog.entries.map((entry) => entry.id)).toContain('my-brand');
    expect(customCatalog.entries.map((entry) => entry.id)).toContain('material-blue');
    const customCss = themeCatalogCss(customCatalog.entries);
    expect(customCss).toContain('html[data-theme-preset="my-brand"][data-theme="light"]');
    expect(customCss).toContain('--accent: #abcdef;');

    const overridden = resolveSiteThemes({ extends: 'classic-serif', name: 'My Brand' }, 'material-pink', temp);
    expect(overridden.defaultId).toBe('material-pink');
    expect(overridden.entries.map((entry) => entry.id)).toContain('my-brand');
  });

  it('builds a site using the configured theme', async () => {
    const input = join(temp, 'content');
    mkdirSync(join(input, 'docs'), { recursive: true });
    writeFileSync(join(input, 'docs.config.json'), JSON.stringify({ title: 'Themed', theme: 'material-blue' }));
    writeFileSync(join(input, 'docs', 'guide.md'), '---\ntitle: Guide\n---\n\n# Hi\n');
    const out = join(temp, 'out');
    await buildProject({ input, out, formats: ['web'] });
    const css = readFileSync(join(out, 'assets', 'theme.css'), 'utf8');
    expect(css).toContain('--accent: #1E88E5;');
    const html = readFileSync(join(out, 'guide.html'), 'utf8');
    expect(html).toContain('assets/theme.css');
    expect(existsSync(join(out, 'assets', 'site.css'))).toBe(true);
    expect(html).toContain('data-theme-default="material-blue"');
    expect(html).toContain('data-theme-preset="material-blue"');
    expect(html).toContain('data-theme-presets="flexoki,classic-serif,material-blue,material-indigo,material-green,material-deep-orange,material-pink,material-purple"');
    expect(html.match(/data-theme-option=/g)?.length).toBe(16);
    expect(html).toContain('data-theme-option="material-blue" aria-pressed="true" title="Material Blue"');
    const siteCss = readFileSync('assets/site.css', 'utf8');
    expect(siteCss).not.toContain('html[data-theme-preset^="material-"]');
    for (const name of ['material-blue', 'material-indigo', 'material-green', 'material-deep-orange', 'material-pink', 'material-purple']) {
      expect(siteCss).toContain(`html[data-theme-preset="${name}"] .doc-title h1`);
      expect(siteCss).toContain(`html[data-theme-preset="${name}"] .markdown-doc > h2`);
    }
  });

  it('includes a custom theme in the picker and uses it as default', async () => {
    const input = join(temp, 'custom-content');
    mkdirSync(join(input, 'docs'), { recursive: true });
    writeFileSync(
      join(input, 'docs.config.json'),
      JSON.stringify({ title: 'Custom', theme: { extends: 'material-blue', name: 'My Brand', light: { accent: '#abcdef' } } })
    );
    writeFileSync(join(input, 'docs', 'guide.md'), '---\ntitle: Guide\n---\n\n# Hi\n');
    const out = join(temp, 'custom-out');
    await buildProject({ input, out, formats: ['web'] });
    const html = readFileSync(join(out, 'guide.html'), 'utf8');
    expect(html).toContain('data-theme-default="my-brand"');
    expect(html).toContain('data-theme-option="my-brand" aria-pressed="true" title="My Brand"');
    expect(html.match(/data-theme-option=/g)?.length).toBe(18);
    expect(readFileSync(join(out, 'assets', 'theme.css'), 'utf8')).toContain('--accent: #abcdef;');
  });

  it('embeds custom theme font files as data URLs', () => {
    const dir = join(temp, 'font-theme');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'Test.woff2'), Buffer.from('wOF2test'));
    const theme = resolveTheme({
      extends: 'flexoki',
      fontSans: '"TestFont", sans-serif',
      fontFiles: [{ family: 'TestFont', src: './Test.woff2', weight: 400, style: 'normal' }],
    }, dir);
    expect(theme.fontFiles?.[0].src).toMatch(/^data:font\/woff2;base64,/);
    const css = themeCss(theme);
    expect(css).toContain('@font-face {');
    expect(css).toContain('font-family: "TestFont";');
    expect(css).toContain('data:font/woff2;base64,');
    expect(css).toContain('font-weight: 400;');
    expect(css).toContain('font-style: normal;');

    const themeFile = join(dir, 'theme.json');
    writeFileSync(themeFile, JSON.stringify({ extends: 'flexoki', fontSans: '"TestFont", sans-serif', fontFiles: [{ family: 'TestFont', src: './Test.woff2' }] }));
    const loaded = resolveTheme(themeFile);
    expect(loaded.fontFiles?.[0].family).toBe('TestFont');

    expect(() => resolveTheme({ fontFiles: [{ family: 'X', src: './missing.woff2' }] }, dir)).toThrow(/not found/);
    writeFileSync(join(dir, 'bad.txt'), 'not a font');
    expect(() => resolveTheme({ fontFiles: [{ family: 'X', src: './bad.txt' }] }, dir)).toThrow(/Unsupported theme font format/);
  });
});
