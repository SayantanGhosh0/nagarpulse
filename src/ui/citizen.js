// Citizen experience: chat-style reporting (text / voice / GPS pin) with a live agent trace.
import { store } from '../store.js';
import { AGENTS } from '../agents/orchestrator.js';
import { nearestLocality } from '../agents/geo.js';
import { CITY } from '../data/geo.js';
import { CATEGORY_BY_ID } from '../data/taxonomy.js';
import { esc, toast, priBadge, catBadge, locName, slaText, sleep } from './common.js';

const SAMPLES = [
  { label: '🕳️ Open manhole (हिंदी)', text: 'खजराना में स्कूल के पास खुला मैनहोल है, बच्चे गिर सकते हैं, तुरंत ढक्कन लगवाइए' },
  { label: '⚡ Live wire (Hinglish)', text: 'Vijay Nagar scheme 54 me street light ke khambe se current aa raha hai, bachche paas me khelte hai' },
  { label: '🚰 Dirty water (EN)', text: 'Dirty smelly water coming from taps in Sudama Nagar for 3 days, two kids are vomiting' },
  { label: '🗑️ Garbage (Hinglish)', text: 'sarafa me 2 din se kachra gaadi nahi aayi, raat ko chaupati ke baad bahut gandagi hai' },
  { label: '🐕 Dog bite (हिंदी)', text: 'भंवरकुआं में आवारा कुत्तों ने आज एक बुजुर्ग को काट लिया, झुंड में घूमते हैं' },
  { label: '🛣️ Pothole (EN)', text: 'Huge pothole on Super Corridor near the bus stop, a biker fell last night' },
  { label: '🦟 Mosquitoes (Hinglish)', text: 'banganga me khali plot me paani bhara hai, machhar bahut ho gaye, 3 logon ko dengue hua' },
  { label: '❓ No location', text: 'naali chok ho gayi hai aur ganda paani ghar ke saamne bhar raha hai' },
];

let pin = null;
let pinMode = false;
let miniMap, miniMarker, pinMarker;

function bubble(html, who = 'bot', meta = '') {
  const chat = document.getElementById('chat');
  const el = document.createElement('div');
  el.className = `bubble ${who}`;
  el.innerHTML = `${html}${meta ? `<div class="meta">${meta}</div>` : ''}`;
  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
  return el;
}

function renderIdleTrace() {
  document.getElementById('trace').innerHTML = AGENTS.map((a) => `
    <div class="agent" data-agent="${a.id}">
      <div class="ic">${a.icon}</div>
      <div class="min-w-0"><div class="text-sm font-semibold text-slate-800">${a.name}</div><div class="text-xs text-slate-500 truncate" data-sum>${esc(a.role)}</div></div>
      <div class="ms" data-ms>idle</div>
    </div>`).join('');
}

async function animateTrace(res) {
  renderIdleTrace();
  const total = document.getElementById('trace-total');
  total.textContent = 'running…';
  for (const step of res.trace) {
    const el = document.querySelector(`.agent[data-agent="${step.id}"]`);
    el.classList.add('running');
    el.querySelector('[data-ms]').textContent = '…';
    await sleep(260);
    el.classList.remove('running');
    el.classList.add('done');
    el.querySelector('[data-sum]').textContent = step.summary;
    el.querySelector('[data-sum]').title = step.summary;
    el.querySelector('[data-ms]').textContent = `${step.ms.toFixed(2)} ms`;
  }
  total.textContent = `✅ ${res.totalMs.toFixed(1)} ms end-to-end · on-device`;
}

function renderTicket(res) {
  const i = res.incident;
  const top3 = (i.top3 || []).map((t) => `${CATEGORY_BY_ID[t.label].icon} ${Math.round(t.p * 100)}%`).join(' · ');
  document.getElementById('ticket').innerHTML = `
    <div class="flex items-center gap-2 flex-wrap mb-2"><span class="font-mono font-bold text-slate-900">${i.id}</span>${priBadge(i.priority)}${catBadge(i.category)}${res.merged ? '<span class="badge bg-indigo-600">🧩 merged duplicate</span>' : ''}${i.needsReview ? '<span class="badge bg-slate-500">👀 human review</span>' : ''}</div>
    <div class="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
      <div><b>Locality:</b> ${esc(locName(i.locality))}${i.landmark ? ` (${esc(i.landmark)})` : ''}</div>
      <div><b>Reports:</b> ${i.reportCount}</div>
      <div class="col-span-2"><b>Department:</b> ${esc(i.dept.name)} → crew <b>${esc(i.crew)}</b></div>
      <div><b>Work order:</b> ${esc(i.workOrder)}</div>
      <div><b>SLA:</b> ${i.slaHours} h · ${slaText(i)}</div>
      <div class="col-span-2"><b>Escalation:</b> ${i.escalation.map(esc).join(' → ')}</div>
      <div class="col-span-2"><b>Classifier:</b> ${esc(i.method)}${top3 ? ` · ${top3}` : ''}</div>
    </div>
    <div class="mt-2">
      <div class="text-[11px] font-semibold text-slate-500 mb-1">Why this priority (score ${i.priority.score}/100)</div>
      ${i.priority.factors.map((f) => `<div class="flex items-center gap-2 text-[11px]"><div class="w-24 shrink-0"><div class="factor-bar" style="width:${Math.max(6, f.pts * 2)}%"></div></div><span class="text-slate-600">+${f.pts} ${esc(f.label)}</span></div>`).join('')}
    </div>
    <button class="btn-sm mt-3" data-open="${i.id}">Open in Command Centre →</button>`;
}

function showOnMiniMap(res) {
  const i = res.incident;
  if (miniMarker) miniMarker.remove();
  miniMarker = L.circleMarker([i.lat, i.lng], { radius: 10, color: '#fff', weight: 2, fillColor: i.priority.color, fillOpacity: 0.95 }).addTo(miniMap)
    .bindTooltip(`${i.id} · ${locName(i.locality)}`, { permanent: true, direction: 'top', offset: [0, -8] });
  miniMap.flyTo([i.lat, i.lng], i.locality ? 15 : 12, { duration: 0.8 });
  document.getElementById('mini-map-hint').textContent = i.locality ? `📍 ${locName(i.locality)} · ${i.geoMethod === 'gps' ? 'GPS pin' : 'resolved from text'}` : '📍 Location unknown, pin requested';
}

async function send(text, channel = 'app') {
  text = (text || '').trim();
  if (!text) return;
  document.getElementById('msg').value = '';
  bubble(esc(text), 'me', `${channel === 'voice' ? '🎙️ voice · ' : ''}${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}${pin ? ' · 📍 pin' : ''}`);
  const typing = bubble('<span class="typing"><span></span><span></span><span></span></span>', 'bot');
  const input = { text, channel, ...(pin ? { lat: pin.lat, lng: pin.lng } : {}) };
  const res = await store.submit(input);
  await animateTrace(res);
  typing.remove();
  bubble(esc(res.reply.text), 'bot', `NagarPulse · ${res.incident.id}`);
  renderTicket(res);
  showOnMiniMap(res);
  setPin(null);
}

function setPin(p) {
  pin = p;
  if (pinMarker) { pinMarker.remove(); pinMarker = null; }
  const st = document.getElementById('pin-status');
  if (p) {
    pinMarker = L.marker([p.lat, p.lng]).addTo(miniMap);
    const near = nearestLocality(p.lat, p.lng);
    st.innerHTML = `📍 Pin set near <b>${esc(near.L.name)}</b> (${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}) · <a href="#" id="pin-clear" class="text-rose-600">clear</a>`;
  } else {
    st.textContent = pinMode ? 'Click on the map to drop a pin…' : '';
  }
}

function initVoice() {
  const btn = document.getElementById('btn-mic');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  btn.addEventListener('click', () => {
    if (!SR) { toast('🎙️ Voice input needs Chrome/Edge (Web Speech API).'); return; }
    const rec = new SR();
    rec.lang = 'hi-IN';
    rec.interimResults = true;
    btn.classList.add('on');
    let finalText = '';
    rec.onresult = (e) => {
      finalText = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      document.getElementById('msg').value = finalText;
    };
    rec.onerror = (e) => { toast('🎙️ ' + e.error); };
    rec.onend = () => { btn.classList.remove('on'); if (finalText) send(finalText, 'voice'); };
    rec.start();
  });
}

export function initCitizen() {
  renderIdleTrace();
  document.getElementById('chips').innerHTML = SAMPLES.map((s, k) => `<button class="chip" data-k="${k}">${esc(s.label)}</button>`).join('');
  document.getElementById('chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (b) send(SAMPLES[+b.dataset.k].text);
  });
  document.getElementById('btn-send').addEventListener('click', () => send(document.getElementById('msg').value));
  document.getElementById('msg').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(e.target.value); });
  bubble('🙏 नमस्ते! Namaste! I am <b>IMC Sahayak</b>.\nTell me about any civic problem (garbage, drainage, water, roads, streetlights, stray animals, encroachment, mosquitoes) in <b>Hindi, English or Hinglish</b>. You can type, speak 🎙️ or drop a 📍 pin.', 'bot', 'NagarPulse');

  miniMap = L.map('mini-map', { zoomControl: false, attributionControl: true }).setView(CITY.center, 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(miniMap);
  miniMap.on('click', (e) => { if (pinMode) { pinMode = false; document.getElementById('btn-pin').classList.remove('on'); setPin({ lat: e.latlng.lat, lng: e.latlng.lng }); } });
  document.getElementById('btn-pin').addEventListener('click', () => {
    pinMode = !pinMode;
    document.getElementById('btn-pin').classList.toggle('on', pinMode);
    setPin(pin);
    if (pinMode) toast('📍 Click on the map (right) to drop a GPS pin');
  });
  document.getElementById('pin-status').addEventListener('click', (e) => { if (e.target.id === 'pin-clear') { e.preventDefault(); setPin(null); } });
  initVoice();
  return { invalidate: () => miniMap.invalidateSize(), send };
}
