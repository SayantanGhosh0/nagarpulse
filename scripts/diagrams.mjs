// Renders docs/diagrams.html sections to PNG (architecture, process flow, use case).
// Usage: node scripts/diagrams.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const OUT = process.argv[3] || 'docs/diagrams';
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 });
await page.goto(BASE + 'docs/diagrams.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
for (const id of ['architecture', 'process-flow', 'use-case']) {
  await page.locator('#' + id).screenshot({ path: `${OUT}/${id}.png` });
  console.log('🖼️ ', id);
}
await browser.close();
