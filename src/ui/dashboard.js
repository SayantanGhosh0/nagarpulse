// Officer command centre: map, KPIs, hotspots, briefing, live feed, charts, queue, review and incident drawer.
import { store } from '../store.js';
import { CATEGORIES, CATEGORY_BY_ID, DEPARTMENTS } from '../data/taxonomy.js';
import { CITY, ZONES, LOCALITY_BY_ID } from '../data/geo.js';
import { computeKpis, predictHotspots, generateBriefing } from '../agents/insight.js';
import { llmBriefing } from '../services/llm.js';
import { esc, toast, priBadge, catBadge, locName, statusBadge, slaText, timeAgo, LANG_LABEL, CHANNEL_ICON, sleep } from './common.js';

let map, incLayer, hotLayer;
const charts = {};
let renderQueued = false;
let lastNewId = null;

function initMap() {
  map = L.map('map', { zoomControl: true }).setView(CITY.center, 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
  hotLayer = L.layerGroup().addTo(map);
  incLayer = L.layerGroup().addTo(map);
}

function renderKpis(k) {
  const cards = [
    { l: 'Open incidents', v: k.open, s: `${k.review} need review` },
    { l: 'Critical (P1) open', v: k.p1, s: 'auto-escalated', c: 'text-rose-600' },
    { l: 'Reports · 24 h', v: k.reportsToday, s: `→ ${k.incidentsToday} unique incidents` },
    { l: 'Duplicates merged', v: k.merged, s: `crew visits saved (of ${k.totalReports})`, c: 'text-indigo-600' },
    { l: 'SLA on-time', v: `${k.slaPct}%`, s: `${k.breached} open past deadline`, c: k.slaPct >= 85 ? 'text-emerald-600' : 'text-amber-600' },
    { l: 'Avg. resolution', v: `${k.avgResH.toFixed(1)} h`, s: 'resolved incidents' },
  ];
  document.getElementById('kpis').innerHTML = cards.map((c) => `<div class="card kpi"><div class="l">${c.l}</div><div class="v ${c.c || ''}">${c.v}</div><div class="s">${c.s}</div></div>`).join('');
}

function renderMap(hot) {
  const cat = document.getElementById('map-cat').value;
  const openOnly = document.getElementById('map-open').checked;
  incLayer.clearLayers();
  for (const i of store.incidents) {
    if (cat && i.category !== cat) continue;
    if (openOnly && i.status === 'resolved') continue;
    const color = i.status === 'resolved' ? '#94a3b8' : i.priority.color;
    const m = L.circleMarker([i.lat, i.lng], { radius: 4 + Math.min(8, i.reportCount * 1.6), color: i.id === lastNewId ? '#0f172a' : '#fff', weight: i.id === lastNewId ? 3 : 1.2, fillColor: color, fillOpacity: 0.88 });
    m.bindPopup(`<div class="space-y-1"><div class="font-mono font-bold">${i.id}</div><div>${priBadge(i.priority)} ${catBadge(i.category)}</div><div>${esc(locName(i.locality))} · ${i.reportCount} report(s) · ${statusBadge(i.status)}</div><div class="text-slate-500">${esc((i.reports[0].text || '').slice(0, 120))}</div><button class="btn-sm" data-open="${i.id}">Details →</button></div>`);
    m.addTo(incLayer);
  }
  hotLayer.clearLayers();
  if (document.getElementById('map-hot').checked) {
    for (const h of hot) {
      L.circle([h.loc.lat, h.loc.lng], { radius: 380 + h.riskPct * 5, color: '#dc2626', weight: 2, dashArray: '6 6', fillColor: '#ef4444', fillOpacity: 0.05 + h.riskPct / 900, className: 'hot-pulse' })
        .bindTooltip(`🔮 ${esc(h.loc.name)} · ${esc(h.cat.label)} · risk ${h.riskPct}<br>${esc(h.reasons.join(', '))}`)
        .addTo(hotLayer);
    }
  }
}

function renderHotspots(hot) {
  document.getElementById('hotspots').innerHTML = hot.length ? hot.map((h, n) => `
    <div class="flex items-center gap-2 text-xs cursor-pointer hover:bg-slate-50 rounded p-1" data-fly="${h.loc.lat},${h.loc.lng}">
      <span class="w-5 text-slate-400 font-bold">${n + 1}</span>
      <span class="text-base">${h.cat.icon}</span>
      <div class="flex-1 min-w-0"><div class="font-semibold text-slate-800">${esc(h.loc.name)} · ${esc(h.cat.label)}</div><div class="text-slate-500 truncate">${esc(h.reasons.join(' · '))}</div></div>
      <div class="w-20"><div class="h-1.5 rounded bg-slate-100"><div class="h-1.5 rounded bg-gradient-to-r from-amber-400 to-rose-600" style="width:${h.riskPct}%"></div></div><div class="text-right text-[10px] text-slate-500">risk ${h.riskPct}</div></div>
    </div>`).join('') : '<div class="text-xs text-slate-500">No hotspots.</div>';
}

function renderFeed() {
  const btn = document.getElementById('btn-feed');
  btn.textContent = store.feedTimer ? '⏸ Stop feed' : '▶ Simulate city feed';
  btn.classList.toggle('bg-rose-100', !!store.feedTimer);
  document.getElementById('feed').innerHTML = store.feedLog.length ? store.feedLog.map((f) => `
    <div class="flex items-start gap-1.5 border-b border-slate-100 pb-1 cursor-pointer" data-open="${f.res.id}">
      <span>${CHANNEL_ICON[f.channel] || '📡'}</span>
      <div class="flex-1 min-w-0"><div class="truncate text-slate-700">${esc(f.text)}</div>
      <div class="text-[10px] text-slate-500">${timeAgo(f.at)} → <b>${f.res.id}</b> · ${CATEGORY_BY_ID[f.res.category].icon} ${esc(locName(f.res.locality))} · ${f.res.ms.toFixed(1)} ms ${f.res.merged ? '· <span class="text-indigo-600 font-semibold">merged</span>' : ''}</div></div>
      <span class="badge" style="background:${{ P1: '#dc2626', P2: '#ea580c', P3: '#ca8a04', P4: '#16a34a' }[f.res.level]}">${f.res.level}</span>
    </div>`).join('') : '<div class="text-slate-500">Start the simulation to stream realistic multilingual complaints from across Indore through the agent pipeline.</div>';
}

function chart(id, cfg) {
  if (charts[id]) { charts[id].data = cfg.data; charts[id].update('none'); return; }
  charts[id] = new Chart(document.getElementById(id), { ...cfg, options: { responsive: true, maintainAspectRatio: false, animation: { duration: 300 }, plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } }, ...(cfg.options || {}) } });
}

function renderCharts(now) {
  const open = store.incidents.filter((i) => i.status !== 'resolved');
  chart('ch-cat', {
    type: 'doughnut',
    data: { labels: CATEGORIES.map((c) => c.label), datasets: [{ data: CATEGORIES.map((c) => open.filter((i) => i.category === c.id).length), backgroundColor: CATEGORIES.map((c) => c.color), borderWidth: 1 }] },
    options: { plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } }, cutout: '58%' },
  });
  const days = [...Array(14)].map((_, k) => { const d = new Date(now - (13 - k) * 864e5); d.setHours(0, 0, 0, 0); return d; });
  const rep = days.map(() => 0), inc = days.map(() => 0);
  for (const i of store.incidents) {
    const idx = days.findIndex((d, k) => i.createdAt >= d.getTime() && (k === 13 || i.createdAt < days[k + 1].getTime()));
    if (idx >= 0) { inc[idx]++; rep[idx] += i.reportCount; }
  }
  chart('ch-trend', {
    type: 'line',
    data: { labels: days.map((d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })), datasets: [
      { label: 'Citizen reports', data: rep, borderColor: '#f97316', backgroundColor: 'rgba(249,115,22,.15)', fill: true, tension: 0.35 },
      { label: 'Unique incidents (after de-dup)', data: inc, borderColor: '#0ea5e9', backgroundColor: 'rgba(14,165,233,.1)', fill: true, tension: 0.35 },
    ] },
    options: { scales: { x: { ticks: { font: { size: 9 } } }, y: { beginAtZero: true, ticks: { font: { size: 9 } } } } },
  });
  const depts = Object.values(DEPARTMENTS);
  chart('ch-dept', {
    type: 'bar',
    data: { labels: depts.map((d) => d.code), datasets: [
      { label: 'Open, within SLA', data: depts.map((d) => open.filter((i) => i.dept.code === d.code && now <= i.slaDue).length), backgroundColor: '#22c55e' },
      { label: 'Open, SLA breached', data: depts.map((d) => open.filter((i) => i.dept.code === d.code && now > i.slaDue).length), backgroundColor: '#ef4444' },
    ] },
    options: { scales: { x: { stacked: true, ticks: { font: { size: 9 } } }, y: { stacked: true, beginAtZero: true, ticks: { font: { size: 9 } } } } },
  });
}

function renderTable() {
  const q = document.getElementById('f-q').value.toLowerCase();
  const pri = document.getElementById('f-pri').value;
  const st = document.getElementById('f-status').value;
  const zone = document.getElementById('f-zone').value;
  const order = { P1: 0, P2: 1, P3: 2, P4: 3 };
  const rows = store.incidents
    .filter((i) => (!pri || i.priority.level === pri) && (!zone || i.zoneId === zone)
      && (st === '' || (st === 'active' ? i.status !== 'resolved' : i.status === st))
      && (!q || `${i.id} ${i.reports.map((r) => r.text).join(' ')} ${locName(i.locality)} ${i.category} ${i.crew}`.toLowerCase().includes(q)))
    .sort((a, b) => (a.status === 'resolved') - (b.status === 'resolved') || order[a.priority.level] - order[b.priority.level] || b.priority.score - a.priority.score)
    .slice(0, 150);
  document.getElementById('tbl').innerHTML = rows.map((i) => `
    <tr data-open="${i.id}" class="${i.id === lastNewId ? 'new-row' : ''}">
      <td class="font-mono">${i.id}</td><td>${priBadge(i.priority)} <span class="text-slate-400">${i.priority.score}</span></td>
      <td>${CATEGORY_BY_ID[i.category].icon} ${esc(CATEGORY_BY_ID[i.category].label)}</td>
      <td>${esc(locName(i.locality))}</td><td>${i.reportCount > 1 ? `<b class="text-indigo-600">${i.reportCount}</b>` : 1}</td>
      <td>${i.dept.code} · ${esc(i.crew)}</td><td>${slaText(i)}</td><td>${statusBadge(i.status)}</td>
    </tr>`).join('') || '<tr><td colspan="8" class="text-slate-500 py-3">No incidents match.</td></tr>';
}

function renderReview() {
  const items = store.incidents.filter((i) => i.needsReview && i.status !== 'resolved').slice(0, 20);
  document.getElementById('review').innerHTML = items.length ? items.map((i) => `
    <div class="border border-slate-200 rounded-lg p-2 text-xs">
      <div class="flex items-center gap-1 mb-1"><span class="font-mono font-semibold cursor-pointer" data-open="${i.id}">${i.id}</span><span class="text-slate-400">· ${esc(locName(i.locality))}</span><span class="ml-auto text-slate-500">${Math.round((i.confidence || 0) * 100)}% conf</span></div>
      <div class="text-slate-700 mb-1.5">“${esc(i.reports[0].text)}”</div>
      <div class="flex items-center gap-1 flex-wrap">
        <span class="text-slate-500">AI: ${CATEGORY_BY_ID[i.category].icon} ${esc(CATEGORY_BY_ID[i.category].label)}</span>
        <button class="btn-sm ml-auto bg-emerald-50 text-emerald-700" data-confirm="${i.id}">✓ Confirm</button>
        <select class="map-ctl" data-fix="${i.id}"><option value="">Correct to…</option>${CATEGORIES.filter((c) => c.id !== i.category).map((c) => `<option value="${c.id}">${c.icon} ${esc(c.label)}</option>`).join('')}</select>
      </div>
    </div>`).join('') : '<div class="text-xs text-slate-500">🎉 Review queue is empty. The AI is confident on all open incidents.</div>';
}

export function renderAll() {
  const now = Date.now();
  const k = computeKpis(store.incidents, now);
  const hot = predictHotspots(store.incidents, store.weather, now);
  renderKpis(k);
  renderMap(hot);
  renderHotspots(hot);
  renderFeed();
  renderCharts(now);
  renderTable();
  renderReview();
}

function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  setTimeout(() => { renderQueued = false; if (!document.getElementById('tab-command').classList.contains('hidden')) renderAll(); }, 120);
}

export function openDrawer(id) {
  const i = store.find(id);
  if (!i) return;
  const d = document.getElementById('drawer');
  const trace = i.lastTrace ? `<h4 class="font-semibold mt-4 mb-1">Agent trace</h4>${i.lastTrace.map((t) => `<div class="flex gap-2 text-xs py-0.5"><span>${t.icon}</span><b class="w-28 shrink-0">${esc(t.name)}</b><span class="text-slate-600 flex-1">${esc(t.summary)}</span><span class="font-mono text-slate-400">${t.ms.toFixed(2)}ms</span></div>`).join('')}` : '<div class="text-xs text-slate-400 mt-4">Historical record (seeded), agent trace not stored.</div>';
  d.innerHTML = `
    <div class="p-5">
      <div class="flex items-start gap-2"><div><div class="font-mono text-lg font-bold">${i.id}</div><div class="text-xs text-slate-500">${esc(locName(i.locality))}${i.zoneId ? ` · ${ZONES[i.zoneId].name} zone · ward ${i.ward}` : ''} · ${timeAgo(i.createdAt)}</div></div><button class="icon-btn ml-auto" id="drawer-close">✕</button></div>
      <div class="flex gap-1 flex-wrap mt-2">${priBadge(i.priority)}${catBadge(i.category)}${statusBadge(i.status)}${i.hazards.map((h) => `<span class="badge bg-rose-700">⚠️ ${esc(h)}</span>`).join('')}</div>
      <h4 class="font-semibold mt-4 mb-1">What citizens said (${i.reportCount})</h4>
      <div class="space-y-1">${i.reports.map((r) => `<div class="text-xs bg-slate-50 rounded p-2"><span class="text-slate-400">${CHANNEL_ICON[r.channel] || ''} ${LANG_LABEL[r.lang] || ''} · ${timeAgo(r.at)}</span><div>${esc(r.text)}</div></div>`).join('')}</div>
      <h4 class="font-semibold mt-4 mb-1">Why priority ${i.priority.level}? (score ${i.priority.score}/100)</h4>
      ${i.priority.factors.map((f) => `<div class="flex items-center gap-2 text-xs py-0.5"><div class="w-28 shrink-0 bg-slate-100 rounded"><div class="factor-bar" style="width:${Math.min(100, f.pts * 2)}%"></div></div><span>+${f.pts} ${esc(f.label)}</span></div>`).join('')}
      <h4 class="font-semibold mt-4 mb-1">Routing &amp; SLA</h4>
      <div class="text-xs grid grid-cols-2 gap-1">
        <div><b>Dept:</b> ${esc(i.dept.name)}</div><div><b>Crew:</b> ${esc(i.crew)}</div>
        <div><b>Work order:</b> ${esc(i.workOrder)}</div><div><b>SLA:</b> ${i.slaHours} h · ${slaText(i)}</div>
        <div class="col-span-2"><b>Escalation:</b> ${(i.escalation || []).map(esc).join(' → ')}</div>
        <div class="col-span-2"><b>Classifier:</b> ${esc(i.method || '')} · ${Math.round((i.confidence || 0) * 100)}% conf</div>
      </div>
      ${trace}
      <h4 class="font-semibold mt-4 mb-1">Timeline</h4>
      ${i.timeline.map((t) => `<div class="text-xs py-0.5"><span class="text-slate-400 font-mono">${new Date(t.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span> · ${esc(t.event)}</div>`).join('')}
      <div class="flex gap-2 flex-wrap mt-5 pt-4 border-t">
        ${i.status === 'open' ? `<button class="btn-sm bg-amber-100 text-amber-800" data-status="in_progress" data-id="${i.id}">🚚 Start work</button>` : ''}
        ${i.status !== 'resolved' ? `<button class="btn-sm bg-emerald-600 text-white" data-status="resolved" data-id="${i.id}">✅ Resolve</button>` : ''}
        <select class="map-ctl" data-fix="${i.id}"><option value="">Re-classify…</option>${CATEGORIES.filter((c) => c.id !== i.category).map((c) => `<option value="${c.id}">${c.icon} ${esc(c.label)}</option>`).join('')}</select>
      </div>
    </div>`;
  d.classList.remove('translate-x-full');
  document.getElementById('drawer-bg').classList.remove('hidden');
}

export function closeDrawer() {
  document.getElementById('drawer').classList.add('translate-x-full');
  document.getElementById('drawer-bg').classList.add('hidden');
}

async function briefing() {
  const box = document.getElementById('briefing');
  const b = generateBriefing(store.incidents, store.weather, Date.now());
  let bullets = b.bullets;
  let engine = 'Edge insight engine (template NLG)';
  box.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
  if (store.llm) {
    const r = await llmBriefing(b, store.llm);
    if (r.ok) { bullets = r.bullets; engine = `LLM-polished (${store.llm.provider})`; } else engine += ` · LLM fallback: ${esc(r.error)}`;
  } else await sleep(350);
  box.innerHTML = `<div class="text-[11px] text-slate-400 mb-1">${esc(b.title)} · ${engine}</div><ul class="space-y-1.5">${bullets.map((x) => `<li class="flex gap-1.5"><span>▸</span><span>${esc(x)}</span></li>`).join('')}</ul>`;
}

export function initDashboard() {
  initMap();
  document.getElementById('map-cat').innerHTML += CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${esc(c.label)}</option>`).join('');
  document.getElementById('f-zone').innerHTML += Object.values(ZONES).map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('');
  ['map-cat', 'map-open', 'map-hot', 'f-pri', 'f-status', 'f-zone'].forEach((id) => document.getElementById(id).addEventListener('change', renderAll));
  document.getElementById('f-q').addEventListener('input', renderTable);
  document.getElementById('btn-brief').addEventListener('click', briefing);
  document.getElementById('btn-feed').addEventListener('click', () => (store.feedTimer ? store.stopFeed() : store.startFeed()));
  const wi = document.getElementById('whatif');
  wi.checked = !!store.settings.whatIf;
  wi.addEventListener('change', () => {
    const changes = store.setWhatIf(wi.checked);
    const up = changes.filter((c) => c.to < c.from).length;
    toast(wi.checked ? `🌧️ Monsoon what-if: 38.5 mm rain in 24 h → <b>${up}</b> drainage/road/health incidents escalated` : `☀️ Back to live forecast: ${changes.length} priorities re-balanced`);
  });
  document.getElementById('hotspots').addEventListener('click', (e) => {
    const el = e.target.closest('[data-fly]');
    if (el) { const [a, b] = el.dataset.fly.split(',').map(Number); map.flyTo([a, b], 15); }
  });
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) { openDrawer(o.dataset.open); return; }
    const s = e.target.closest('[data-status]');
    if (s) { store.setStatus(s.dataset.id, s.dataset.status); openDrawer(s.dataset.id); toast(`Incident ${s.dataset.id} → ${s.dataset.status.replace('_', ' ')}; citizen notified`); return; }
    const c = e.target.closest('[data-confirm]');
    if (c) { store.confirm(c.dataset.confirm); toast('✓ Confirmed, added to the training set'); }
    if (e.target.id === 'drawer-close' || e.target.id === 'drawer-bg') closeDrawer();
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest('[data-fix]');
    if (f && f.value) {
      const id = f.dataset.fix;
      store.reclassify(id, f.value);
      toast(`🧠 Model retrained on-device with your correction; ${id} re-routed to ${esc(DEPARTMENTS[CATEGORY_BY_ID[f.value].dept].name)}`);
      if (!document.getElementById('drawer').classList.contains('translate-x-full')) openDrawer(id);
    }
  });
  store.addEventListener('change', (e) => {
    if (e.detail && e.detail.type === 'report') lastNewId = e.detail.res.incident.id;
    queueRender();
  });
  return {
    show() { setTimeout(() => { map.invalidateSize(); renderAll(); }, 30); },
    map: () => map,
  };
}

export { LOCALITY_BY_ID };
