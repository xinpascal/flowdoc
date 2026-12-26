import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright-core';
import temml from 'temml';
import { NESTED_FRAMES_SCRIPT } from './nested.js';

const SITE_CSS = readFileSync(fileURLToPath(new URL('../assets/site.css', import.meta.url)), 'utf8');
const TEMML_CSS = readFileSync(fileURLToPath(new URL('../assets/temml.css', import.meta.url)), 'utf8');

export class Rasterizer {
  private creating?: Promise<Page>;
  private pageInstance?: Page;

  constructor(private readonly browser: Browser, private readonly themeCss: string) {}

  private page(): Promise<Page> {
    if (this.pageInstance) return Promise.resolve(this.pageInstance);
    this.creating ??= this.browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1280, height: 900 } }).then((page) => {
      this.pageInstance = page;
      return page;
    });
    return this.creating;
  }

  async diagram(svg: string, width: number, height: number): Promise<{ data: Buffer; type: 'png'; width: number; height: number }> {
    const page = await this.page();
    await page.setViewportSize({ width: Math.max(120, Math.ceil(width) + 40), height: Math.max(120, Math.ceil(height) + 40) });
    await page.setContent(
      `<!doctype html><html data-theme="light"><head><style>${SITE_CSS}\n${this.themeCss}\n#fig svg{display:block;max-width:none;}</style></head><body><div id="fig" data-pele-theme="auto">${svg}</div></body></html>`,
      { waitUntil: 'load' }
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.evaluate(NESTED_FRAMES_SCRIPT);
    const data = await page.locator('#fig > svg').screenshot({ type: 'png' });
    return { data: Buffer.from(data), type: 'png', width, height };
  }

  async math(tex: string, display: boolean): Promise<{ data: Buffer; type: 'png'; width: number; height: number }> {
    const mathml = temml.renderToString(tex, { displayMode: display, throwOnError: false });
    const page = await this.page();
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.setContent(
      `<!doctype html><html data-theme="light"><head><style>${SITE_CSS}\n${this.themeCss}\n${TEMML_CSS}\nhtml,body{margin:0;background:var(--ink);}#fig{display:inline-block;padding:3px;background:var(--ink);color:var(--fg-secondary);font-size:14px;} math{color:var(--fg-secondary);}</style></head><body><div id="fig">${mathml}</div></body></html>`,
      { waitUntil: 'load' }
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const box = await page.locator('#fig').boundingBox();
    const data = await page.locator('#fig').screenshot({ type: 'png' });
    return { data: Buffer.from(data), type: 'png', width: box?.width ?? 80, height: box?.height ?? 30 };
  }

  async imageFile(path: string): Promise<{ data: Buffer; type: 'png' | 'jpg' | 'gif' | 'bmp'; width: number; height: number }> {
    const ext = extname(path).toLowerCase();
    if (ext === '.svg') {
      const svg = readFileSync(path, 'utf8');
      const page = await this.page();
      await page.setContent(
        `<!doctype html><html data-theme="light"><head><style>${SITE_CSS}\n${this.themeCss}\n#fig svg{display:block;max-width:none;}</style></head><body><div id="fig" data-pele-theme="auto">${svg}</div></body></html>`,
        { waitUntil: 'load' }
      );
      await page.evaluate(NESTED_FRAMES_SCRIPT);
      const size = await page.locator('#fig > svg').evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      await page.setViewportSize({ width: Math.max(120, Math.ceil(size.width) + 40), height: Math.max(120, Math.ceil(size.height) + 40) });
      const data = await page.locator('#fig > svg').screenshot({ type: 'png' });
      return { data: Buffer.from(data), type: 'png', width: size.width, height: size.height };
    }
    const type = ext === '.jpg' || ext === '.jpeg' ? 'jpg' : ext === '.gif' ? 'gif' : ext === '.bmp' ? 'bmp' : 'png';
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.gif' ? 'image/gif' : ext === '.bmp' ? 'image/bmp' : ext === '.webp' ? 'image/webp' : 'image/png';
    const page = await this.page();
    // Data URLs work inside setContent(), where about:blank cannot load file:// images.
    const dataUrl = `data:${mime};base64,${readFileSync(path).toString('base64')}`;
    await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff"><img id="img" src="${dataUrl}" /></body></html>`, { waitUntil: 'load' });
    await page.evaluate(async () => {
      const image = document.getElementById('img') as HTMLImageElement;
      if (!image.complete) await new Promise((resolve) => { image.onload = resolve; image.onerror = resolve; });
      await document.fonts.ready;
    });
    const size = await page.locator('#img').evaluate((el) => ({ width: (el as HTMLImageElement).naturalWidth, height: (el as HTMLImageElement).naturalHeight }));
    return { data: readFileSync(path), type, width: size.width, height: size.height };
  }

  async close(): Promise<void> {
    if (this.creating) await (await this.creating).close();
    this.pageInstance = undefined;
    this.creating = undefined;
  }
}
