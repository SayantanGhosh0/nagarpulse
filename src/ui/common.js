// Shared UI helpers.
import { CATEGORY_BY_ID } from '../data/taxonomy.js';
import { LOCALITY_BY_ID } from '../data/geo.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg, ms = 3600) {
  const box = document.getElementById('toast');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

export const priBadge = (p) => `<span class="badge" style="background:${p.color}">${p.level} · ${p.label}</span>`;
export const catBadge = (id) => { const c = CATEGORY_BY_ID[id]; return `<span class="badge" style="background:${c.color}">${c.icon} ${esc(c.label)}</span>`; };
export const locName = (id) => (id && LOCALITY_BY_ID[id] ? LOCALITY_BY_ID[id].name : 'Unknown');

export const STATUS = {
  open: { label: 'Open', cls: 'bg-rose-100 text-rose-700' },
  in_progress: { label: 'In progress', cls: 'bg-amber-100 text-amber-800' },
  resolved: { label: 'Resolved', cls: 'bg-emerald-100 text-emerald-700' },
};
export const statusBadge = (s) => `<span class="text-[10px] font-semibold rounded px-1.5 py-0.5 ${STATUS[s].cls}">${STATUS[s].label}</span>`;

export function timeAgo(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function slaText(inc) {
  if (inc.status === 'resolved') {
    const ok = inc.resolvedAt <= inc.slaDue;
    return `<span class="${ok ? 'text-emerald-600' : 'text-rose-600'} font-semibold">${ok ? 'Met' : 'Missed'}</span>`;
  }
  const rem = inc.slaDue - Date.now();
  const h = Math.floor(Math.abs(rem) / 3.6e6);
  const m = Math.floor((Math.abs(rem) % 3.6e6) / 6e4);
  return rem < 0
    ? `<span class="text-rose-600 font-semibold">Breached ${h}h</span>`
    : `<span class="${rem < 3 * 3.6e6 ? 'text-amber-600' : 'text-slate-600'}">${h}h ${m}m left</span>`;
}

export const LANG_LABEL = { en: 'EN', hi: 'हिं', hinglish: 'Hinglish' };
export const CHANNEL_ICON = { app: '📱', whatsapp: '💬', voice: '🎙️', 'call-centre': '☎️', feed: '📡' };

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
