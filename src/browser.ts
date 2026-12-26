import { existsSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';

const CANDIDATES = [
  process.env.CHROME,
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

export function findChrome(): string | undefined {
  return CANDIDATES.find((candidate): candidate is string => !!candidate && existsSync(candidate));
}

export async function launchBrowser(): Promise<Browser> {
  const executablePath = findChrome();
  try {
    return await chromium.launch(executablePath ? { executablePath, headless: true } : { headless: true });
  } catch (error) {
    const hint = 'Install Chrome/Chromium, set the CHROME environment variable to its executable, or run `npx playwright install chromium`.';
    throw new Error(`Unable to launch Chromium for PDF/DOCX generation. ${hint}\n${(error as Error).message}`);
  }
}
