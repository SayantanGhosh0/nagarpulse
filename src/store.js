// App state: incidents, on-device model, settings, weather. Persists to localStorage; emits 'change' events.
import { NaiveBayes } from './ml/nb.js';
import { CORPUS, FEED } from './data/corpus.js';
import { generateSeed } from './data/seed.js';
import { processReport } from './agents/orchestrator.js';
import { priorityAgent } from './agents/priority.js';
import { routingAgent } from './agents/routing.js';
import { CATEGORY_BY_ID, DEPARTMENTS, HAZARD_CUES } from './data/taxonomy.js';
import { LOCALITY_BY_ID } from './data/geo.js';
import { fetchWeather, MONSOON_WHATIF } from './services/weather.js';

const KEY = 'nagarpulse.v1';
const SETTINGS_KEY = 'nagarpulse.settings';

class Store extends EventTarget {
  constructor() {
    super();
    this.incidents = [];
    this.seq = 1;
    this.corrections = [];
    this.settings = { llm: { provider: 'gemini', key: '', model: '', baseUrl: '' }, whatIf: false };
    this.liveWeather = { next24hMm: 0, next48hMm: 0, maxProb: 0, source: 'loading…' };
    this.model = null;
    this.feedTimer = null;
    this.feedLog = [];
    this.modelTrainMs = 0;
  }

  init() {
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch { /* ignore */ }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
    if (saved && saved.incidents && Date.now() - saved.seededAt < 24 * 3.6e6) {
      Object.assign(this, { incidents: saved.incidents, seq: saved.seq, corrections: saved.corrections || [], seededAt: saved.seededAt });
    } else {
      this.reseed();
    }
    this.trainModel();
    fetchWeather().then((w) => { this.liveWeather = w; this.emit('weather'); });
  }

  reseed() {
    const { incidents, seq } = generateSeed({ now: Date.now() });
    this.incidents = incidents;
    this.seq = seq + 100;
    this.seededAt = Date.now();
    this.feedLog = [];
    this.save();
  }

  trainModel() {
    const t = performance.now();
    this.model = new NaiveBayes().train(CORPUS);
    for (const c of this.corrections) this.model.learn(c.t, c.c, 2);
    this.modelTrainMs = +(performance.now() - t).toFixed(1);
  }

  get weather() { return this.settings.whatIf ? MONSOON_WHATIF : this.liveWeather; }
  get llm() { return this.settings.llm && this.settings.llm.key ? this.settings.llm : null; }

  ctx() {
    return { model: this.model, incidents: this.incidents, weather: this.weather, llm: this.llm, now: Date.now(), seq: () => this.seq++ };
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify({ incidents: this.incidents, seq: this.seq, corrections: this.corrections, seededAt: this.seededAt })); } catch { /* quota */ }
  }

  saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.emit('settings');
  }

  emit(type, detail = {}) { this.dispatchEvent(new CustomEvent(type, { detail })); if (type !== 'change') this.dispatchEvent(new CustomEvent('change', { detail: { type, ...detail } })); }

  async submit(input) {
    const res = await processReport(input, this.ctx());
    this.save();
    this.emit('report', { res });
    return res;
  }

  find(id) { return this.incidents.find((i) => i.id === id); }

  setStatus(id, status) {
    const inc = this.find(id);
    if (!inc) return;
    inc.status = status;
    inc.updatedAt = Date.now();
    if (status === 'resolved') inc.resolvedAt = Date.now();
    inc.timeline.push({ at: Date.now(), event: status === 'resolved' ? 'Marked resolved by officer, citizen notified for feedback' : 'Crew started work' });
    this.save();
    this.emit('incident', { id });
  }

  reprioritize(inc) {
    const hazards = HAZARD_CUES.filter((h) => inc.hazards.includes(h.label));
    const ctx = this.ctx();
    const before = inc.priority.level;
    inc.priority = priorityAgent({ category: inc.category, hazards, durationDays: inc.durationDays || 0, lat: inc.lat, lng: inc.lng, locality: LOCALITY_BY_ID[inc.locality], reportCount: inc.reportCount, incidentId: inc.id }, ctx);
    return before !== inc.priority.level ? { from: before, to: inc.priority.level } : null;
  }

  // Officer corrects the category → online learning + re-route.
  reclassify(id, category) {
    const inc = this.find(id);
    if (!inc) return;
    const old = inc.category;
    inc.category = category;
    inc.needsReview = false;
    for (const r of inc.reports) { this.corrections.push({ t: r.text, c: category }); this.model.learn(r.text, category, 2); }
    this.reprioritize(inc);
    const routing = routingAgent({ category, zoneId: inc.zoneId, priority: inc.priority }, this.ctx());
    Object.assign(inc, { dept: routing.dept, crew: routing.crew, workOrder: routing.workOrder, slaHours: routing.slaHours, slaDue: inc.createdAt + routing.slaHours * 3.6e6 });
    inc.timeline.push({ at: Date.now(), event: `Officer re-classified ${CATEGORY_BY_ID[old].label} → ${CATEGORY_BY_ID[category].label}; model retrained; re-routed to ${DEPARTMENTS[CATEGORY_BY_ID[category].dept].name}` });
    this.save();
    this.emit('incident', { id, retrained: true });
  }

  confirm(id) {
    const inc = this.find(id);
    if (!inc) return;
    inc.needsReview = false;
    for (const r of inc.reports) { this.corrections.push({ t: r.text, c: inc.category }); this.model.learn(r.text, inc.category, 1); }
    inc.timeline.push({ at: Date.now(), event: 'Officer confirmed AI classification (added to training set)' });
    this.save();
    this.emit('incident', { id, retrained: true });
  }

  setWhatIf(on) {
    this.settings.whatIf = on;
    this.saveSettings();
    const changes = [];
    for (const inc of this.incidents) {
      if (inc.status === 'resolved') continue;
      const ch = this.reprioritize(inc);
      if (ch) changes.push({ id: inc.id, ...ch });
    }
    this.save();
    this.emit('weather', { changes });
    return changes;
  }

  startFeed(intervalMs = 3500) {
    if (this.feedTimer) return;
    const tick = async () => {
      const item = FEED[Math.floor(Math.random() * FEED.length)];
      const channel = ['whatsapp', 'app', 'voice', 'call-centre'][Math.floor(Math.random() * 4)];
      const res = await this.submit({ text: item.t, channel });
      this.feedLog.unshift({ at: Date.now(), text: item.t, res: { id: res.incident.id, merged: res.merged, level: res.incident.priority.level, category: res.incident.category, ms: res.totalMs, locality: res.incident.locality }, channel });
      this.feedLog = this.feedLog.slice(0, 40);
      this.emit('feed');
    };
    tick();
    this.feedTimer = setInterval(tick, intervalMs);
    this.emit('feed');
  }

  stopFeed() { clearInterval(this.feedTimer); this.feedTimer = null; this.emit('feed'); }

  reset() {
    this.stopFeed();
    this.corrections = [];
    this.reseed();
    this.trainModel();
    this.emit('reset');
  }
}

export const store = new Store();
