---
title: Themes
description: Built-in theme presets, custom theme files, and theme-aware output.
order: 4
---

Every theme defines both a light and a dark palette. The website switches between them at runtime, while PDF and DOCX use the selected theme's light palette.

## Runtime theme switching

The static website bundles all preset themes plus any custom theme, and shows a row of theme dots in the sidebar and mobile header. Single-file reports, diff pages, and slide decks bundle all presets too and show the same theme dots (plus a light/dark/system toggle) in the top-right corner, with `--theme` setting the initial preset:

- each dot is filled with that theme's primary foreground color
- clicking a dot switches the palette without rebuilding the site
- the light/dark/system toggle switches color mode independently
- a reader's choices are saved in `localStorage`

The theme selected in `docs.config.json` or with `--theme` is the default for new visitors.

## Built-in presets

| Preset | Character |
| --- | --- |
| `flexoki` (default) | Warm neutral paper palette with a black primary foreground |
| `classic-serif` | Flexoki-like warm paper palette with Times New Roman / Courier New fonts for formal documents |
| `material-blue` | Material Design blue primary foreground |
| `material-indigo` | Material Design indigo primary foreground |
| `material-green` | Material Design green primary foreground |
| `material-deep-orange` | Material Design deep orange primary foreground |
| `material-pink` | Material Design pink primary foreground |
| `material-purple` | Material Design purple primary foreground |

Flexoki and Classic Serif keep plain headings. Material themes add distinct heading decorations: filled blocks, full-width underlines, centered titles with lines behind a title mask, offset shadow boxes, outlined badges, or gradient lines. The DOCX output mirrors these heading styles.

## Selecting a theme

Set the default in `docs.config.json`:

```json
{
  "title": "My Docs",
  "theme": "material-blue"
}
```

Or override it on the command line:

```shell
flowdoc build ./content --out ./dist --theme classic-serif
```

## Custom themes

Create a JSON theme file and reference it from `docs.config.json` or `--theme`. Start from a preset with `extends`, then override site colors, syntax colors, diagram colors, or fonts for `light` and/or `dark`:

```json
{
  "extends": "material-blue",
  "name": "my-brand",
  "fontSans": "Georgia, serif",
  "fontMono": "Courier New, monospace",
  "fontFiles": [
    { "family": "Inter", "src": "./fonts/Inter-Regular.woff2", "weight": 400, "style": "normal" }
  ],
  "light": {
    "ink": "#ffffff",
    "panel": "#f5f5f5",
    "accent": "#205ea6",
    "syntax": { "red": "#af3029" },
    "diagram": {
      "bg": "#ffffff",
      "border": "#1f1f1f",
      "series": ["#af3029", "#bc5215", "#ad8301", "#66800b", "#24837b", "#205ea6", "#5e409d", "#a02f6f"]
    }
  },
  "dark": {
    "ink": "#100f0f",
    "panel": "#1c1b1a",
    "accent": "#4385be",
    "diagram": { "border": "#6f6e69" }
  }
}
```

Reference the file:

```json
{ "theme": "./my-theme.json" }
```

You can also pass the object directly as `theme` in `docs.config.json`, or use `--theme ./my-theme.json`. `fontFiles` embeds local `.woff2`/`.woff`/`.ttf`/`.otf` files (resolved relative to the theme file) as `@font-face` data URLs so reports, slides, and offline sites carry custom fonts without extra requests. Invalid theme names, unknown palette tokens, and missing/unsupported font files report errors.

## Palette keys

- **Site**: `ink` (page background), `panel`, `line`, `lineHover`, `lineActive`, `faint`, `muted`, `foreground` (primary foreground for titles and headings), `foregroundSecondary` (secondary foreground for body text), `accent`, `selection`
- **Legacy aliases**: `paper` maps to `foreground`, `body` maps to `foregroundSecondary`
- **Syntax**: `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `magenta`, `muted`, `comment`
- **Diagram**: `bg`, `fg`, `fgOnLight`, `fgOnDark`, `muted`, `line`, `surface`, `surfaceAlt`, `border`, `accent`, `critical`, `series` (array of 8 colors), `divider`, `cardBorder`
- **Typography**: `fontSans`, `fontMono`, `fontFiles` (array of `{ family, src, weight?, style? }`)

## Theme CSS variables

The generated stylesheet exposes the palette as CSS custom properties such as `--ink`, `--panel`, `--fg-primary`, `--fg-secondary`, `--accent`, and Pele diagram variables such as `--pele-bg`, `--pele-fg`, and `--pele-border`. Mermaid diagrams use the secondary foreground as their text color, so they stay neutral and match body content rather than headings.
