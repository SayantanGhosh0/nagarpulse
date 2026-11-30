// Records a captioned end-to-end demo video (WebM) with Playwright + local Chrome.
// Usage: node scripts/record-demo.mjs [baseUrl] [outFile]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync, renameSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const OUT = process.argv[3] || 'docs/demo/nagarpulse-demo.webm';
const TMP = join(dirname(OUT), '.rec');
mkdirSync(TMP, { recursive: true });
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));
const W = 1440, H = 810;

// An explicit window size equal to the viewport avoids a cropped / grey-padded screencast in new headless mode.
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: [`--window-size=${W},${H}`] });
const context = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } } });
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);

const overlay = async () => page.evaluate(() => {
  if (document.getElementById('cap')) return;
  const c = document.createElement('div');
  c.id = 'cap';
  c.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:99999;background:rgba(15,23,42,.92);color:#fff;padding:12px 22px;border-radius:14px;font:600 20px/1.35 ui-sans-serif,system-ui;max-width:1100px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35);transition:opacity .25s';
  document.body.appendChild(c);
});
const cap = async (text, ms = 0) => { await overlay(); await page.evaluate((t) => { const c = document.getElementById('cap'); c.style.opacity = t ? '1' : '0'; if (t) c.innerHTML = t; }, text); if (ms) await wait(ms); };
const card = async (html, ms) => {
  await page.evaluate((h) => {
    const d = document.createElement('div');
    d.id = 'card';
    d.style.cssText = 'position:fixed;inset:0;z-index:100000;display:grid;place-items:center;background:linear-gradient(135deg,#0f172a,#1e293b 55%,#7c2d12);color:#fff;text-align:center;font-family:ui-sans-serif,system-ui';
    d.innerHTML = h;
    document.body.appendChild(d);
  }, html);
  await wait(ms);
  await page.evaluate(() => document.getElementById('card')?.remove());
};
const typeMsg = async (text) => { await page.click('#msg'); await page.type('#msg', text, { delay: 28 }); await wait(300); await page.press('#msg', 'Enter'); };

// Fresh context = empty localStorage, so no reload is needed (a reload can shrink the screencast frame).
await page.goto(BASE + '#citizen', { waitUntil: 'networkidle' });
await wait(800);

await card(`<div><div style="font-size:64px">🏙️</div><div style="font-size:54px;font-weight:800;margin-top:8px">NagarPulse <span style="color:#fb923c">नगरपल्स</span></div>
  <div style="font-size:24px;opacity:.85;margin-top:10px">Agentic civic intelligence for Indore</div>
  <div style="font-size:17px;opacity:.65;margin-top:22px">Build 2036 · Frontier 06 (The Rise of New India) × Frontier 01 (Agentic AI)</div></div>`, 3800);

await cap('A citizen reports an <b>open manhole near a school, in Hindi</b>, the way people actually text the city', 600);
await typeMsg('खजराना में स्कूल के पास खुला मैनहोल है, बच्चे गिर सकते हैं, तुरंत ढक्कन लगवाइए');
await wait(2600);
await cap('7 AI agents: language &amp; hazards → category → location → de-dup → <b>explainable priority (P1)</b> → crew + SLA → reply in Hindi. <b>~10 ms, on-device</b>', 4800);
await cap('Hinglish: <b>live wire near children</b> → P1 Critical, Electrical crew, 4 h SLA, with a safety tip', 300);
await page.click('.chip[data-k="1"]');
await wait(4300);
await cap('Someone else reports the same manhole in Hinglish → <b>merged as a duplicate</b>: one work order, crowd signal raises severity', 300);
await typeMsg('Khajrana school ke paas manhole khula hai, dhakkan hi nahi hai, koi gir jayega');
await wait(4500);
await cap('No location in the message? The agent <b>asks the citizen for a GPS pin</b> instead of guessing', 300);
await page.click('.chip[data-k="7"]');
await wait(4000);

await cap('<b>Command centre</b> for IMC: live priority map, KPIs, SLA timers, duplicates merged', 300);
await page.click('[data-tab="command"]');
await wait(4200);
await cap('🌧️ <b>Monsoon what-if</b>: with a 38 mm rain forecast, drainage, road &amp; health incidents are re-prioritised automatically', 300);
await page.check('#whatif');
await wait(4200);
await cap('🧾 <b>AI daily briefing</b> for the Municipal Commissioner, plus predicted hotspots for the next 48 h', 300);
await page.click('#btn-brief');
await wait(4200);
await page.uncheck('#whatif');
await cap('📡 <b>Live city feed</b>: multilingual WhatsApp / voice / app complaints stream through the agent pipeline', 300);
await page.click('#btn-feed');
await wait(6500);
await page.click('#btn-feed');
await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'smooth' }));
await wait(1500);
await cap('🔍 <b>Explainable &amp; auditable</b>: every priority point, routing decision and agent step is recorded', 300);
await page.click('#tbl tr[data-open]');
await wait(5000);
await page.click('#drawer-close');
await page.evaluate(() => document.getElementById('review').scrollIntoView({ block: 'center', behavior: 'smooth' }));
await wait(1200);
await cap('🧑‍⚖️ <b>Human-in-the-loop</b>: an officer correction retrains the on-device model instantly', 1200);
const fix = page.locator('#review select[data-fix]').first();
if (await fix.count()) { const opts = await fix.locator('option').allTextContents(); await fix.selectOption({ index: Math.min(1, opts.length - 1) }); }
await wait(3500);

await cap('📈 Benchmarked on a held-out Hindi / English / Hinglish set: <b>90.6% accuracy · 99.4% locality · 98.4% de-dup F1 · &lt;1 ms p50 · ₹0 API cost</b>', 300);
await page.click('[data-tab="how"]');
await wait(2500);
await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'smooth' }));
await wait(4200);
await cap('', 200);
await card(`<div><div style="font-size:46px;font-weight:800">NagarPulse</div>
  <div style="font-size:22px;opacity:.85;margin-top:12px">Faster, fairer, explainable civic response for Indore, and every Tier-2/3 city in Bharat</div>
  <div style="font-size:20px;margin-top:26px;color:#fdba74">github.com/SayantanGhosh0/nagarpulse</div>
  <div style="font-size:20px;margin-top:6px;color:#93c5fd">sayantanghosh0.github.io/nagarpulse</div></div>`, 4200);

const video = page.video();
await context.close();
await browser.close();
const src = await video.path();
mkdirSync(dirname(OUT), { recursive: true });
renameSync(src, OUT);
for (const f of readdirSync(TMP)) rmSync(join(TMP, f), { force: true });
rmSync(TMP, { recursive: true, force: true });
console.log('🎬 saved', OUT);
