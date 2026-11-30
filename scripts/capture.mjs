// Smoke-tests the app in a real browser and captures screenshots for docs / pitch deck.
// Usage: node scripts/capture.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const OUT = process.argv[3] || 'docs/screenshots';
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const shot = async (name, opts = {}) => { await page.screenshot({ path: `${OUT}/${name}.png`, ...opts }); console.log('📸', name); };
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(BASE + '?fresh=1#citizen', { waitUntil: 'networkidle' });
await page.evaluate(() => { localStorage.clear(); });
await page.reload({ waitUntil: 'networkidle' });
await wait(1200);

await page.click('.chip[data-k="0"]');
await wait(2800);
await shot('01-citizen-hindi-open-manhole');
await page.click('.chip[data-k="1"]');
await wait(2800);
await shot('02-citizen-hinglish-live-wire');
await page.click('.chip[data-k="2"]');
await wait(2800);
await page.click('.chip[data-k="7"]');
await wait(2800);
await shot('03-citizen-no-location');

await page.click('[data-tab="command"]');
await wait(2000);
await shot('04-command-centre');
await shot('05-command-centre-full', { fullPage: true });
await page.click('#btn-brief');
await wait(900);
await page.check('#whatif');
await wait(1200);
await page.click('#btn-brief');
await wait(900);
await shot('06-monsoon-whatif-briefing');
await page.click('#btn-feed');
await wait(7500);
await page.click('#btn-feed');
await wait(500);
await shot('07-live-feed');
await page.uncheck('#whatif');
await wait(500);
await page.click('#tbl tr[data-open]');
await wait(900);
await shot('08-incident-drawer-explainability');
await page.click('#drawer-close');
await wait(400);
await page.evaluate(() => document.getElementById('review').scrollIntoView({ block: 'center' }));
await wait(600);
await shot('09-review-queue');

await page.click('[data-tab="how"]');
await wait(4000);
await shot('10-how-it-works', { fullPage: true });

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No console errors ✅');
await browser.close();
