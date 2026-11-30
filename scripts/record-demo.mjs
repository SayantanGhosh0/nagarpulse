// Records a narrated, captioned 1080p demo of NagarPulse.
// Playwright drives Chrome, a DevTools screencast captures frames, and ffmpeg encodes them.
// Voice-over comes from the macOS `say` command; elsewhere the video is captioned only.
// Usage: FFMPEG=/path/to/ffmpeg node scripts/record-demo.mjs [baseUrl] [out.webm] [out.mp4]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync, writeFileSync, readFileSync, rmSync, statSync, linkSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const OUT_WEBM = resolve(process.argv[3] || 'docs/demo/nagarpulse-demo.webm');
const OUT_MP4 = process.argv[4] ? resolve(process.argv[4]) : null;
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => existsSync(p));
const W = 1440, H = 810; // CSS viewport, rendered at 2x and captured at 1920x1080
const WORK = join(tmpdir(), 'nagarpulse-rec');
rmSync(WORK, { recursive: true, force: true });
mkdirSync(join(WORK, 'frames'), { recursive: true });
mkdirSync(join(WORK, 'voice'), { recursive: true });

// ---------- voice-over ----------
const voiceList = spawnSync('say', ['-v', '?'], { encoding: 'utf8' });
const hasSay = voiceList.status === 0;
const hasVoice = (v) => hasSay && new RegExp(`^${v}\\s`, 'm').test(voiceList.stdout);
const NARRATOR = process.env.VOICE || ['Aman', 'Rishi', 'Tara', 'Daniel', 'Samantha'].find(hasVoice);
const HINDI_VOICE = ['Lekha'].find(hasVoice);
const RATE = process.env.RATE || '168';
const SR = 22050;

function readWav(file) {
  const b = readFileSync(file);
  let off = 12, fmt = null;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4);
    const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(off + 10), rate: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22) };
    if (id === 'data') {
      if (!fmt || fmt.channels !== 1 || fmt.rate !== SR || fmt.bits !== 16) throw new Error(`unexpected WAV format in ${file}`);
      return b.subarray(off + 8, off + 8 + size);
    }
    off += 8 + size + (size % 2);
  }
  throw new Error('no data chunk in ' + file);
}

function wavFile(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// segments: string (narrator) or [voice, text]; joined with a short pause.
function tts(id, segments) {
  if (!NARRATOR || !segments) return { pcm: null, sec: 0 };
  const parts = [];
  for (const [k, seg] of [].concat(segments).map((s, k) => [k, Array.isArray(s) ? s : [NARRATOR, s]])) {
    const [voice, text] = seg;
    if (!voice) continue;
    const f = join(WORK, 'voice', `${id}-${k}.wav`);
    execFileSync('say', ['-v', voice, '-r', RATE, '--file-format=WAVE', `--data-format=LEI16@${SR}`, '-o', f, text]);
    if (parts.length) parts.push(Buffer.alloc(Math.round(SR * 0.35) * 2));
    parts.push(readWav(f));
  }
  const pcm = Buffer.concat(parts);
  return { pcm, sec: pcm.length / 2 / SR };
}

// ---------- browser helpers ----------
let page;
const wait = (ms) => page.waitForTimeout(ms);
const cap = (html) => page.evaluate((h) => window.__cap(h), html);
const card = (html) => page.evaluate((h) => window.__card(h), html);
const scrollTop = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
const scrollCardOf = (id, block = 'center') => page.evaluate(([i, b]) => document.getElementById(i)?.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: b }), [id, block]);

async function cursorTo(sel, { click = false } = {}) {
  const loc = page.locator(sel).first();
  if (!(await loc.count())) return false;
  let box = await loc.boundingBox();
  if (!box) return false;
  if (box.y < 64 || box.y + box.height > H - 8) { await loc.scrollIntoViewIfNeeded().catch(() => {}); box = await loc.boundingBox(); }
  if (!box) return false;
  const x = box.x + Math.min(box.width / 2, 160), y = box.y + box.height / 2;
  await page.evaluate(([a, b]) => window.__cur(a, b), [x, y]);
  await page.mouse.move(x, y, { steps: 5 });
  await wait(620);
  if (click) {
    await page.evaluate(([a, b]) => window.__rip(a, b), [x, y]);
    await page.mouse.click(x, y);
    await wait(150);
  }
  return true;
}

async function typeAndSend(text) {
  await cursorTo('#msg', { click: true });
  await page.keyboard.type(text, { delay: 18 });
  await wait(350);
  await cursorTo('#btn-send', { click: true });
  await page.evaluate(() => document.activeElement?.blur());
}

async function injectOverlays() {
  await page.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = `.logo-pulse,.hot-pulse{animation:none!important}
      #toast{bottom:92px!important}
      body{padding-bottom:120px}
      #np-cur{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transition:transform .55s cubic-bezier(.25,.8,.35,1),opacity .3s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}
      .np-rip{position:fixed;z-index:2147483646;pointer-events:none;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid #f97316;animation:nprip .6s ease-out forwards}
      @keyframes nprip{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
      #np-cap{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483645;background:rgba(15,23,42,.93);color:#fff;padding:10px 24px;border-radius:14px;font:600 19px/1.4 ui-sans-serif,system-ui,-apple-system;max-width:1280px;width:max-content;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transition:opacity .35s;pointer-events:none}
      #np-card{position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;background:linear-gradient(135deg,#0f172a,#1e293b 55%,#7c2d12);color:#fff;text-align:center;font-family:ui-sans-serif,system-ui,-apple-system;opacity:0;transition:opacity .5s;pointer-events:none}
      .np-pc{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:18px 20px;font-size:21px;font-weight:700;text-align:left}
      .np-pc span{display:block;font-size:16px;font-weight:500;opacity:.78;margin-top:6px}`;
    document.head.appendChild(st);
    const cur = document.createElement('div');
    cur.id = 'np-cur';
    cur.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2.5l15 8.2-6.6 1.6-3 6.4z" fill="#0f172a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    cur.style.transform = 'translate(720px,430px)';
    document.body.appendChild(cur);
    const capEl = document.createElement('div');
    capEl.id = 'np-cap';
    document.body.appendChild(capEl);
    window.__cur = (x, y) => { cur.style.transform = `translate(${x - 5}px,${y - 3}px)`; };
    window.__rip = (x, y) => { const r = document.createElement('div'); r.className = 'np-rip'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };
    window.__cap = (h) => { if (h) capEl.innerHTML = h; capEl.style.opacity = h ? '1' : '0'; };
    window.__card = (h) => {
      let c = document.getElementById('np-card');
      cur.style.opacity = h ? '0' : '1';
      if (h) {
        if (!c) { c = document.createElement('div'); c.id = 'np-card'; document.body.appendChild(c); }
        c.innerHTML = h;
        requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = '1'; }));
      } else if (c) { c.style.opacity = '0'; setTimeout(() => c.remove(), 550); }
    };
  });
}

// ---------- story ----------
const HINDI = 'खजराना में स्कूल के पास खुला मैनहोल है, बच्चे गिर सकते हैं, तुरंत ढक्कन लगवाइए';
const DUP = 'Khajrana school ke paas manhole khula hai, dhakkan hi nahi hai, koi gir jayega';

const TITLE = `<div><div style="font-size:66px">🏙️</div><div style="font-size:58px;font-weight:800;margin-top:6px">NagarPulse <span style="color:#fb923c">नगरपल्स</span></div>
  <div style="font-size:26px;opacity:.88;margin-top:12px">Agentic civic intelligence for Indore</div>
  <div style="font-size:18px;opacity:.65;margin-top:26px">Build 2036 · Frontier 06 (The Rise of New India) × Frontier 01 (Agentic AI)</div></div>`;
const PROBLEM = `<div style="max-width:1120px"><div style="font-size:15px;letter-spacing:.22em;color:#fdba74;font-weight:800">THE CHALLENGE · INDORE</div>
  <div style="font-size:42px;font-weight:800;margin-top:12px;line-height:1.2">India's cleanest city, 7 years running.<br>Staying there needs faster civic response.</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:34px">
    <div class="np-pc">🗣️ 3 languages<span>Hindi, English and Hinglish, often vague: "naali chok hai"</span></div>
    <div class="np-pc">🔁 Duplicates<span>the same problem is reported again and again</span></div>
    <div class="np-pc">🐢 Manual triage<span>an open manhole waits behind a flickering light</span></div>
  </div>
  <div style="margin-top:36px;font-size:25px;color:#86efac;font-weight:800">NagarPulse → 7 AI agents · on-device · ₹0 API cost</div></div>`;
const END = `<div><div style="font-size:50px;font-weight:800">NagarPulse <span style="color:#fb923c">नगरपल्स</span></div>
  <div style="font-size:24px;opacity:.88;margin-top:14px">Faster, fairer, explainable civic response for Indore, and every growing city in Bharat</div>
  <div style="font-size:22px;margin-top:30px;color:#fdba74">github.com/SayantanGhosh0/nagarpulse</div>
  <div style="font-size:22px;margin-top:8px;color:#93c5fd">sayantanghosh0.github.io/nagarpulse</div></div>`;

const SCENES = [
  { id: 'title', lead: 0.6, say: 'This is Nagar Pulse: agentic civic intelligence for Indore. Built for Frontier six, The Rise of New India, with agentic A I from Frontier one.',
    run: async () => { await card(TITLE); } },
  { id: 'problem', lead: 0.7, say: 'Indore has been India\'s cleanest city seven years in a row, and staying there needs fast civic response. But complaints arrive in Hindi, English and Hinglish, the same problem is reported again and again, and triage is manual. Nagar Pulse solves this with a team of A I agents.',
    run: async () => { await card(null); await wait(560); await card(PROBLEM); } },
  { id: 'hindi', caption: '📱 A citizen reports an open manhole near a school, <b>in Hindi</b>',
    say: ['A citizen reports an open manhole near a school, in Hindi, exactly the way people text the city.', [HINDI_VOICE, HINDI]],
    run: async () => { await card(null); await wait(700); await typeAndSend(HINDI); await wait(2600); } },
  { id: 'trace', caption: '🧠 7 agents: language &amp; hazards → drainage → Khajrana → de-dup → <b>P1 critical, 100/100</b> → crew + 4 h SLA → reply in Hindi',
    say: 'Seven agents take over. Intake detects Hindi and flags two hazards. The classifier picks drainage. Geo finds Khajrana, in the east zone. De-dup checks for existing reports. Priority scores it one hundred out of one hundred, critical, and shows why. Routing assigns the drainage crew with a four hour deadline. And the response agent replies in Hindi, with a safety tip. All in milliseconds, on the device.',
    run: async (sc) => {
      const ids = ['intake', 'classifier', 'geo', 'dedup', 'priority', 'routing', 'response'];
      const per = Math.max(900, (sc.voice.sec * 1000 - 5200) / ids.length);
      for (const id of ids) { await cursorTo(`.agent[data-agent="${id}"]`); await wait(per - 620); }
      await scrollCardOf('ticket'); await wait(900); await cursorTo('#ticket .factor-bar'); await wait(1500);
    } },
  { id: 'livewire', caption: '⚡ Hinglish: live wire near children → <b>P1 Critical</b>, electrical crew, safety tip',
    say: 'Next, a Hinglish report: a streetlight pole leaking current, where children play. It becomes P one, critical, and goes straight to the electrical crew.',
    run: async () => { await scrollTop(); await wait(800); await cursorTo('.chip[data-k="1"]', { click: true }); await wait(2800); await scrollCardOf('ticket'); await wait(1300); } },
  { id: 'dup', pad: 3200, caption: '🧩 The same manhole, reported again in Hinglish → <b>merged into the existing ticket</b>',
    say: 'Now another resident reports the same manhole, this time in Hinglish. Nagar Pulse recognises the same problem and merges it into the existing ticket. One work order instead of two.',
    run: async () => {
      await scrollTop(); await wait(800); await typeAndSend(DUP); await wait(2800); await scrollCardOf('ticket'); await wait(1500);
      const ok = await page.evaluate(() => window.nagarpulse.store.incidents.some((i) => i.category === 'drainage' && i.reportCount >= 2 && i.lastTrace));
      console.log(ok ? '  ✅ duplicate merged into the existing ticket' : '  ⚠️ duplicate was NOT merged');
    } },
  { id: 'noloc', caption: '📍 No location in the message → the agent <b>asks for a GPS pin</b> instead of guessing',
    say: 'If a message has no location, the agent doesn\'t guess. It asks the citizen to drop a pin.',
    run: async () => { await scrollTop(); await wait(800); await cursorTo('.chip[data-k="7"]', { click: true }); await wait(2600); } },
  { id: 'command', caption: '🛰️ <b>IMC Command Centre</b>: live priority map, KPIs and SLA tracking',
    say: 'Officers get a live command centre: a priority map of Indore, open and critical incidents, duplicates merged, on-time S L A, and resolution time.',
    run: async () => {
      await scrollTop(); await wait(500);
      await cursorTo('[data-tab="command"]', { click: true }); await wait(1800);
      for (let k = 1; k <= 6; k++) { await cursorTo(`#kpis > div:nth-child(${k})`); await wait(200); }
    } },
  { id: 'whatif', caption: '🌧️ <b>Monsoon what-if</b>: a heavy-rain forecast re-prioritises drainage, road &amp; health incidents',
    say: 'With the monsoon what-if, a heavy rain forecast instantly re-prioritises drainage, road and health incidents, so crews can be ready before the rain arrives.',
    run: async () => { await cursorTo('#whatif', { click: true }); await wait(1600); await cursorTo('#hotspots'); await wait(600); } },
  { id: 'brief', caption: '🧾 <b>AI daily briefing</b> + 🔮 hotspots predicted for the next 48 hours',
    say: 'The insight agent writes the commissioner\'s daily briefing, and predicts the hotspots for the next forty-eight hours.',
    run: async () => { await cursorTo('#btn-brief', { click: true }); await wait(1300); await cursorTo('#briefing'); await wait(900); await cursorTo('#hotspots [data-fly]', { click: true }); await wait(1600); } },
  { id: 'feed', caption: '📡 <b>Simulated city feed</b>: multilingual complaints flow through the agents in real time',
    say: 'This simulated city feed streams multilingual complaints from across Indore through the agents, in real time. Each one is classified, located and prioritised in about a millisecond, and the map and counters update live.',
    run: async (sc) => {
      for (let k = 0; k < 3; k++) await cursorTo('#map .leaflet-control-zoom-out', { click: true });
      await scrollCardOf('feed'); await wait(900);
      await cursorTo('#btn-feed', { click: true });
      await wait(Math.max(6000, sc.voice.sec * 1000 - 4200));
      await cursorTo('#btn-feed', { click: true });
    } },
  { id: 'drawer', caption: '🔍 <b>Explainable &amp; auditable</b>: citizen reports, priority factors, routing, agent trace, timeline',
    say: 'Every decision is explainable and auditable: what citizens said, each priority factor, the routing, the agent trace, and the full timeline.',
    run: async () => {
      const id = await page.evaluate(() => window.nagarpulse.store.incidents.find((i) => i.category === 'drainage' && i.reportCount >= 2 && i.lastTrace)?.id);
      await scrollCardOf('tbl'); await wait(1100);
      await cursorTo(id ? `#tbl tr[data-open="${id}"]` : '#tbl tr[data-open]', { click: true }); await wait(1400);
      for (let k = 1; k <= 3; k++) { await page.evaluate((n) => document.getElementById('drawer').scrollTo({ top: n * 330, behavior: 'smooth' }), k); await wait(1500); }
    } },
  { id: 'review', caption: '🧑‍⚖️ <b>Human-in-the-loop</b>: an officer correction retrains the on-device model instantly',
    say: 'Low-confidence cases go to a human. When an officer corrects one, the on-device model retrains instantly.',
    run: async () => {
      await cursorTo('#drawer-close', { click: true }); await wait(600);
      await scrollCardOf('review'); await wait(1100);
      if (await cursorTo('#review select[data-fix]')) { await wait(250); await page.locator('#review select[data-fix]').first().selectOption({ index: 1 }); }
      await wait(2200);
    } },
  { id: 'bench', caption: '📈 Held-out benchmark (Hindi / English / Hinglish): <b>90.6% accuracy · 99.4% locality · 98.4% de-dup F1 · &lt;1 ms · ₹0</b>',
    say: 'On a held-out benchmark in Hindi, English and Hinglish, Nagar Pulse reaches ninety point six percent category accuracy, over ninety-nine percent locality accuracy, and ninety-eight percent de-duplication F one. Each report takes under a millisecond, at zero A P I cost.',
    run: async () => {
      await scrollTop(); await wait(800);
      await cursorTo('[data-tab="how"]', { click: true }); await wait(1500);
      await cursorTo('#arch'); await wait(1200);
      await scrollCardOf('bench'); await wait(1200); await cursorTo('#bench'); await wait(600);
    } },
  { id: 'end', caption: '', lead: 0.6, pad: 2200, say: 'Nagar Pulse: faster, fairer, explainable civic response for Indore, and for every growing city in Bharat. Thank you.',
    run: async () => { await card(END); } },
];

const RUN = SCENES.slice(0, Number(process.env.SCENES_LIMIT) || SCENES.length);
console.log(`🎙️  narrator: ${NARRATOR || 'none (captions only)'}${HINDI_VOICE ? `, Hindi voice: ${HINDI_VOICE}` : ''}`);
let speechSec = 0;
for (const sc of RUN) { sc.voice = tts(sc.id, sc.say); speechSec += sc.voice.sec; }
console.log(`🎙️  ${speechSec.toFixed(1)} s of narration generated`);

// ---------- record ----------
// No viewport emulation: the screencast captures the real window surface, so size the real window instead.
// Translate prompts and the automation banner would steal viewport height mid-recording.
const browser = await chromium.launch({ executablePath: CHROME, headless: true, ignoreDefaultArgs: ['--enable-automation'], args: [`--window-size=${W},${H}`, '--force-device-scale-factor=2', '--test-type', '--lang=en-US'] });
const context = await browser.newContext({ viewport: null });
page = await context.newPage();
const cdp = await context.newCDPSession(page);
const { windowId } = await cdp.send('Browser.getWindowForTarget');
async function fitWindow() {
  for (let k = 0; k < 5; k++) {
    const [ow, oh, iw, ih] = await page.evaluate(() => [outerWidth, outerHeight, innerWidth, innerHeight]);
    if (iw === W && ih === H) return true;
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { width: W + (ow - iw), height: H + (oh - ih) } });
    await page.waitForTimeout(400);
  }
  return false;
}
await fitWindow();
await page.goto(BASE + '#citizen', { waitUntil: 'networkidle' });
// Chrome slides in a ~34 px bar a few seconds after load: wait for it, restore the exact viewport, then require stability.
async function settleViewport(maxMs = 10000) {
  const start = Date.now();
  let refitAt = 0;
  while (Date.now() - start < maxMs) {
    await page.waitForTimeout(250);
    const [iw, ih] = await page.evaluate(() => [innerWidth, innerHeight]);
    if (iw !== W || ih !== H) { await page.waitForTimeout(700); await fitWindow(); refitAt = Date.now(); continue; }
    if (refitAt && Date.now() - refitAt > 2000) return 'refitted';
    if (!refitAt && Date.now() - start > 6500) return 'stable';
  }
  return 'timeout';
}
console.log('🖥️  viewport settle:', await settleViewport());
console.log('🖥️  viewport', await page.evaluate(() => `${innerWidth}x${innerHeight} @${devicePixelRatio}x`));
await injectOverlays();
await wait(400);

const frames = [];
let skipped = 0;
let refitting = false;
const jpegSize = (buf) => { for (let i = 2; i + 9 < buf.length;) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xc3) return `${buf.readUInt16BE(i + 7)}x${buf.readUInt16BE(i + 5)}`; i += 2 + buf.readUInt16BE(i + 2); } return '?'; };
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  const buf = Buffer.from(data, 'base64');
  if (jpegSize(buf) !== '1920x1080') {
    skipped++;
    if (!refitting) { refitting = true; fitWindow().catch(() => {}).finally(() => { refitting = false; }); }
    return;
  }
  const file = join(WORK, 'frames', `f${String(frames.length).padStart(6, '0')}.jpg`);
  writeFileSync(file, buf);
  frames.push({ file, t: metadata.timestamp || Date.now() / 1000 });
});
const T0 = Date.now() / 1000;
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

const voiceTrack = [];
for (const sc of RUN) {
  const t0 = Date.now();
  const lead = sc.lead ?? 0.3;
  sc.at = t0 / 1000 - T0;
  if (sc.caption !== undefined) await cap(sc.caption);
  if (sc.voice.pcm) voiceTrack.push({ pcm: sc.voice.pcm, at: t0 / 1000 + lead });
  await sc.run(sc);
  const rest = (sc.voice.sec + lead) * 1000 + (sc.pad ?? 700) - (Date.now() - t0);
  if (rest > 0) await wait(rest);
  const vp = await page.evaluate(() => [innerWidth, innerHeight, Math.round(scrollY)]);
  console.log(`  ${sc.id.padEnd(9)} ${((Date.now() - t0) / 1000).toFixed(1)} s  (voice ${sc.voice.sec.toFixed(1)} s)  viewport ${vp[0]}x${vp[1]} scrollY ${vp[2]}${vp[0] !== W || vp[1] !== H ? '  ⚠️ viewport changed, refitting' : ''}`);
  if (vp[0] !== W || vp[1] !== H) await fitWindow();
}
const tEnd = Date.now() / 1000;
if (process.env.DEBUG_REC) {
  console.log(await page.evaluate(() => JSON.stringify({ scrollY, innerW: innerWidth, innerH: innerHeight, vv: [visualViewport.offsetTop, visualViewport.width, visualViewport.height, visualViewport.scale], dpr: devicePixelRatio, cap: document.getElementById('np-cap').getBoundingClientRect().toJSON(), capOpacity: getComputedStyle(document.getElementById('np-cap')).opacity, cur: document.getElementById('np-cur').getBoundingClientRect().toJSON() })));
  await page.screenshot({ path: '/tmp/np-debug.png' });
  console.log('last frame', frames[frames.length - 1].file, 'frame count', frames.length);
}
await cdp.send('Page.stopScreencast');
await browser.close();
if (!frames.length) throw new Error('no frames captured');
console.log(`🖼️  ${frames.length} frames kept at 1920x1080, ${skipped} off-size frames dropped`);

// ---------- assemble ----------
const total = tEnd - T0;
// Constant 30 fps timeline: each output frame hard-links the latest captured frame at that instant.
const FPS = 30;
mkdirSync(join(WORK, 'cfr'), { recursive: true });
for (let k = 0, j = 0, n = Math.ceil(total * FPS); k < n; k++) {
  const t = T0 + k / FPS;
  while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
  linkSync(frames[j].file, join(WORK, 'cfr', `c${String(k).padStart(6, '0')}.jpg`));
}

const inputs = ['-framerate', String(FPS), '-i', join(WORK, 'cfr', 'c%06d.jpg')];
let filter = '[0:v]scale=1920:1080:flags=lanczos,format=yuv420p[v]';
const maps = ['-map', '[v]'];
if (voiceTrack.length) {
  const pcm = Buffer.alloc(Math.ceil(total * SR) * 2);
  for (const v of voiceTrack) {
    const off = Math.max(0, Math.round((v.at - T0) * SR)) * 2;
    v.pcm.copy(pcm, off, 0, Math.max(0, Math.min(v.pcm.length, pcm.length - off)));
  }
  writeFileSync(join(WORK, 'voice.wav'), wavFile(pcm));
  inputs.push('-i', join(WORK, 'voice.wav'));
  filter += ';[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]';
  maps.push('-map', '[a]');
}
const ff = (args) => execFileSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', filter, ...maps, ...args], { stdio: 'inherit' });
mkdirSync(dirname(OUT_WEBM), { recursive: true });
ff(['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '31', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', ...(voiceTrack.length ? ['-c:a', 'libopus', '-b:a', '96k'] : []), OUT_WEBM]);
if (OUT_MP4) {
  mkdirSync(dirname(OUT_MP4), { recursive: true });
  ff(['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', ...(voiceTrack.length ? ['-c:a', 'aac', '-b:a', '128k'] : []), OUT_MP4]);
}
if (process.env.TRANSCRIPT) {
  const plain = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
  const said = (sc) => [].concat(sc.say || []).map((seg) => (Array.isArray(seg) ? `*(Hindi voice reads the complaint)* ${seg[1]}` : seg)).join(' ');
  const rows = RUN.map((sc) => `| ${mmss(Math.max(0, sc.at))} | ${plain(sc.caption) || { title: 'Title card', problem: 'Problem card', end: 'End card' }[sc.id] || sc.id} | ${said(sc).replace(/\|/g, '/')} |`);
  writeFileSync(process.env.TRANSCRIPT, `# NagarPulse demo video: transcript\n\nThe video is narrated (macOS voices: ${NARRATOR}${HINDI_VOICE ? `, with ${HINDI_VOICE} reading the Hindi complaint` : ''}), captioned and 1920×1080, ${mmss(total)} long. It lives at the same link: https://sayantanghosh0.github.io/nagarpulse/docs/demo/nagarpulse-demo.webm. An MP4 copy for YouTube or Drive is \`submission/demo/nagarpulse-demo.mp4\`.\n\nTo re-record it, start \`npm start\` in \`nagarpulse/\`, then in a second terminal run \`pip3 install imageio-ffmpeg && FFMPEG=$(python3 -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())') npm run demo\`.\n\n| Time | On screen | Narration |\n|---|---|---|\n${rows.join('\n')}\n`);
  console.log('📝 transcript →', process.env.TRANSCRIPT);
}
const mb = (f) => (statSync(f).size / 1048576).toFixed(1) + ' MB';
console.log(`🎬 ${total.toFixed(1)} s · ${frames.length} frames → ${OUT_WEBM} (${mb(OUT_WEBM)})${OUT_MP4 ? ` · ${OUT_MP4} (${mb(OUT_MP4)})` : ''}`);
rmSync(WORK, { recursive: true, force: true });
