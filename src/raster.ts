import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright-core';
import { LIGHT_DIAGRAM_TOKENS } from './theme.js';

export class Rasterizer {
  private creating?: Promise<Page>;
  private pageInstance?: Page;

  constructor(private readonly browser: Browser) {}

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
      `<!doctype html><html><head><style>html,body{margin:0;background:#fff;}${LIGHT_DIAGRAM_TOKENS}svg{display:block;}</style></head><body><div id="fig" data-pele-theme="light">${svg}</div></body></html>`,
      { waitUntil: 'load' }
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const data = await page.locator('#fig > svg').screenshot({ type: 'png' });
    return { data: Buffer.from(data), type: 'png', width, height };
  }

  async imageFile(path: string): Promise<{ data: Buffer; type: 'png' | 'jpg' | 'gif' | 'bmp'; width: number; height: number }> {
    const ext = extname(path).toLowerCase();
    if (ext === '.svg') {
      const svg = readFileSync(path, 'utf8');
      const page = await this.page();
      await page.setContent(
        `<!doctype html><html><head><style>html,body{margin:0;background:#fff;}${LIGHT_DIAGRAM_TOKENS}svg{display:block;max-width:none;}</style></head><body><div id="fig" data-pele-theme="light">${svg}</div></body></html>`,
        { waitUntil: 'load' }
      );
      const size = await page.locator('#fig > svg').evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      await page.setViewportSize({ width: Math.max(120, Math.ceil(size.width) + 40), height: Math.max(120, Math.ceil(size.height) + 40) });
      const data = await page.locator('#fig > svg').screenshot({ type: 'png' });
      return { data: Buffer.from(data), type: 'png', width: size.width, height: size.height };
    }
    const type = ext === '.jpg' || ext === '.jpeg' ? 'jpg' : ext === '.gif' ? 'gif' : ext === '.bmp' ? 'bmp' : 'png';
    const page = await this.page();
    await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff"><img id="img" src="${pathToFileURL(path).href}" /></body></html>`, { waitUntil: 'load' });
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
