// App bootstrap: tabs, header status pills, settings modal.
import { store } from './store.js';
import { initCitizen } from './ui/citizen.js';
import { initDashboard } from './ui/dashboard.js';
import { renderHow } from './ui/how.js';
import { toast } from './ui/common.js';

store.init();
const citizen = initCitizen();
const dashboard = initDashboard();

function showTab(name) {
  if (!['citizen', 'command', 'how'].includes(name)) name = 'citizen';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('hidden', t.id !== `tab-${name}`));
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  window.scrollTo(0, 0);
  if (name === 'command') dashboard.show();
  if (name === 'citizen') setTimeout(citizen.invalidate, 30);
  if (name === 'how') renderHow();
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
}
document.getElementById('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
document.addEventListener('click', (e) => { if (e.target.closest('#ticket [data-open]')) showTab('command'); });

function renderPills() {
  const w = store.weather;
  document.getElementById('pill-weather').innerHTML = `${w.next24hMm >= 2.5 ? '🌧️' : '☁️'} ${w.next24hMm.toFixed(1)} mm rain · 24 h <span class="opacity-70">(${w.simulated ? 'what-if' : w.source})</span>`;
  const ai = document.getElementById('pill-ai');
  ai.textContent = store.llm ? `● Edge AI + LLM (${store.llm.provider})` : '● Edge AI on-device';
}
store.addEventListener('weather', renderPills);
store.addEventListener('settings', renderPills);
renderPills();

// Settings modal
const modal = document.getElementById('modal');
const $ = (id) => document.getElementById(id);
document.getElementById('btn-settings').addEventListener('click', () => {
  const l = store.settings.llm;
  $('s-provider').value = l.provider || 'gemini';
  $('s-key').value = l.key || '';
  $('s-model').value = l.model || '';
  $('s-base').value = l.baseUrl || '';
  const s = store.model.stats();
  $('s-model-info').textContent = `On-device model: multinomial Naive Bayes · ${s.features.toLocaleString()} features · ${s.docs} training examples (incl. ${store.corrections.length} officer corrections) · trained in ${store.modelTrainMs} ms.`;
  modal.classList.remove('hidden');
});
$('modal-close').addEventListener('click', () => modal.classList.add('hidden'));
$('s-save').addEventListener('click', () => {
  store.settings.llm = { provider: $('s-provider').value, key: $('s-key').value.trim(), model: $('s-model').value.trim(), baseUrl: $('s-base').value.trim() };
  store.saveSettings();
  modal.classList.add('hidden');
  toast(store.llm ? '✨ LLM assist enabled for low-confidence cases (edge fallback stays on)' : 'Edge-only mode');
});
$('s-clear').addEventListener('click', () => { $('s-key').value = ''; store.settings.llm.key = ''; store.saveSettings(); toast('Key cleared'); });
$('s-reset').addEventListener('click', () => { store.reset(); modal.classList.add('hidden'); toast('Demo data reset'); dashboard.show(); });

showTab(location.hash.slice(1) || 'citizen');
window.nagarpulse = { store, showTab, send: citizen.send };
