// Diagram tokens for the generated site, PDF, and DOCX rasterization.
export const LIGHT_DIAGRAM_TOKENS = `
[data-pele-theme="light"], [data-pele-theme="auto"] {
  --pele-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --pele-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --pele-radius: 4px;
  --pele-bg: #ffffff;
  --pele-fg: #100f0f;
  --pele-fg-on-light: #1f1f1f;
  --pele-fg-on-dark: #ffffff;
  --pele-muted: #6e6e6e;
  --pele-line: #5a5a5a;
  --pele-surface: #fafafa;
  --pele-surface-alt: #f4f4f4;
  --pele-border: #1f1f1f;
  --pele-accent: #205ea6;
  --pele-critical: #af3029;
  --pele-series-1: #d14d41;
  --pele-series-2: #da702c;
  --pele-series-3: #d0a215;
  --pele-series-4: #879a39;
  --pele-series-5: #3aa99f;
  --pele-series-6: #4385be;
  --pele-series-7: #8b7ec8;
  --pele-series-8: #ce5d97;
}
`;

export const DARK_DIAGRAM_TOKENS = `
[data-pele-theme="dark"] {
  --pele-bg: #1c1b1a;
  --pele-fg: #cecdc3;
  --pele-muted: #878580;
  --pele-line: #878580;
  --pele-surface: #282726;
  --pele-surface-alt: #343331;
  --pele-border: #6f6e69;
  --pele-accent: #4385be;
  --pele-critical: #d14d41;
  --pele-series-1: #d14d41;
  --pele-series-2: #da702c;
  --pele-series-3: #d0a215;
  --pele-series-4: #879a39;
  --pele-series-5: #3aa99f;
  --pele-series-6: #4385be;
  --pele-series-7: #8b7ec8;
  --pele-series-8: #ce5d97;
}
`;

// The static HTML uses data-theme on <html> and data-pele-theme="auto" on figures.
export const AUTO_DIAGRAM_CSS = `
${LIGHT_DIAGRAM_TOKENS.replace('[data-pele-theme="light"], [data-pele-theme="auto"]', ':where([data-pele-theme="auto"])')}
${DARK_DIAGRAM_TOKENS.replace('[data-pele-theme="dark"]', ':where(html[data-theme="dark"]) [data-pele-theme="auto"]')}
`;
