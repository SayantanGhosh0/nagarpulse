// Deterministic synthetic history (last 14 days) so the command centre is meaningful on first load.
import { LOCALITIES, LOCALITY_BY_ID, ZONES } from './geo.js';
import { CATEGORIES, CATEGORY_BY_ID, HAZARD_CUES } from './taxonomy.js';
import { mulberry32 } from '../ml/text.js';
import { priorityAgent } from '../agents/priority.js';
import { routingAgent } from '../agents/routing.js';
import { makeIncidentId } from '../agents/orchestrator.js';

// Category → localities with higher incidence (low-lying / dense / growth areas).
const AFFINITY = {
  drainage: ['khajrana', 'banganga', 'pardesipura', 'musakhedi', 'malharganj', 'bhawarkua', 'sudama-nagar'],
  garbage: ['sarafa', 'rajwada', 'malharganj', 'khajrana', 'chhawni', 'banganga'],
  water: ['sudama-nagar', 'rajendra-nagar', 'annapurna', 'bicholi', 'rau', 'gandhi-nagar'],
  roads: ['super-corridor', 'nipania', 'rau', 'bicholi', 'lasudia', 'kanadia', 'airport-road'],
  streetlight: ['silicon-city', 'bicholi', 'kanadia', 'super-corridor', 'rau', 'lasudia'],
  animals: ['khajrana', 'bhawarkua', 'pipliyahana', 'tilak-nagar', 'vijay-nagar', 'chandan-nagar'],
  encroachment: ['rajwada', 'sarafa', 'palasia', 'malharganj', 'bengali-square', 'mhow-naka'],
  health: ['banganga', 'musakhedi', 'khajrana', 'pardesipura', 'chandan-nagar', 'pipliyahana'],
};
const WEIGHTS = { drainage: 18, garbage: 17, water: 14, roads: 15, streetlight: 10, animals: 10, encroachment: 7, health: 9 };
const EXTRA = {
  en: ['near the main gate', 'behind the community hall', 'in lane no. 4', 'opposite the temple', 'near the bus stop', 'next to the school'],
  hi: ['मंदिर के सामने', 'गली नंबर 4 में', 'बस स्टॉप के पास', 'स्कूल के पास', 'सामुदायिक भवन के पीछे'],
  hinglish: ['mandir ke saamne', 'gali no 4 me', 'bus stop ke paas', 'school ke paas', 'park ke peeche'],
};

function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }
function weighted(rnd, w) {
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  let r = rnd() * tot;
  for (const [k, v] of Object.entries(w)) { if ((r -= v) <= 0) return k; }
  return Object.keys(w)[0];
}

export function generateSeed({ now = Date.now(), count = 150, seed = 2036 } = {}) {
  const rnd = mulberry32(seed);
  const incidents = [];
  let seq = 1;
  const ctx = { now, incidents, weather: { next24hMm: 0, next48hMm: 0 }, seq: () => seq++ };
  for (let n = 0; n < count; n++) {
    const category = weighted(rnd, WEIGHTS);
    const cat = CATEGORY_BY_ID[category];
    const locId = rnd() < 0.65 ? pick(rnd, AFFINITY[category]) : pick(rnd, LOCALITIES).id;
    const L = LOCALITY_BY_ID[locId];
    // skew towards recent days, with a recent drainage surge in the east and north-west
    let ageH = Math.pow(rnd(), 1.4) * 14 * 24;
    if (category === 'drainage' && ['E', 'NW'].includes(L.zone) && rnd() < 0.5) ageH = rnd() * 60;
    const createdAt = now - ageH * 3.6e6;
    const lang = pick(rnd, ['en', 'hi', 'hinglish', 'hinglish']);
    const r = Math.sqrt(rnd()) * 650;
    const a = rnd() * Math.PI * 2;
    const lat = L.lat + (r * Math.cos(a)) / 111320;
    const lng = L.lng + (r * Math.sin(a)) / (111320 * Math.cos((L.lat * Math.PI) / 180));
    const hazards = rnd() < 0.14 ? [pick(rnd, HAZARD_CUES.slice(0, 7))] : [];
    const reportCount = 1 + (rnd() < 0.35 ? Math.floor(rnd() * 4) + 1 : 0);
    const locName = lang === 'hi' ? L.hi : L.name;
    const base = cat.samples[lang];
    const text = lang === 'hi' ? `${locName} ${pick(rnd, EXTRA.hi)}: ${base}` : lang === 'hinglish' ? `${locName} ${pick(rnd, EXTRA.hinglish)}, ${base}` : `${base}, ${pick(rnd, EXTRA.en)} in ${locName}`;
    const pctx = { ...ctx, now: createdAt };
    const priority = priorityAgent({ category, hazards, lat, lng, locality: L, reportCount, incidentId: 'seed' }, pctx);
    const routing = routingAgent({ category, zoneId: L.zone, priority }, pctx);
    // resolution model: older items mostly resolved, P1 resolved faster
    const resolveH = routing.slaHours * (0.35 + rnd() * (rnd() < 0.82 ? 0.8 : 1.9));
    const resolved = ageH > resolveH && rnd() < 0.93;
    const inProgress = !resolved && rnd() < 0.45;
    const reports = Array.from({ length: reportCount }, (_, k) => ({ id: `S${seq++}`, text, lang, channel: pick(rnd, ['app', 'whatsapp', 'voice', 'call-centre']), at: createdAt + k * rnd() * 6 * 3.6e6, lat, lng }));
    const inc = {
      id: makeIncidentId(createdAt, seq++), category, confidence: 0.8 + rnd() * 0.19, top3: [], needsReview: rnd() < 0.05, method: 'Edge ensemble (Naive Bayes + lexicon)',
      locality: L.id, zoneId: L.zone, ward: L.ward, lat, lng, geoMethod: rnd() < 0.6 ? 'gps' : 'text', landmark: null,
      hazards: hazards.map((h) => h.label), lang, durationDays: 0,
      status: resolved ? 'resolved' : inProgress ? 'in_progress' : 'open', createdAt, updatedAt: createdAt, resolvedAt: resolved ? createdAt + resolveH * 3.6e6 : null,
      reports, reportCount, priority, dept: routing.dept, crew: routing.crew, workOrder: routing.workOrder, slaHours: routing.slaHours, slaDue: routing.slaDue, escalation: routing.escalation,
      timeline: [{ at: createdAt, event: `Reported via ${reports[0].channel}` }, { at: createdAt + 6e4, event: `Routed to ${routing.dept.name}, crew ${routing.crew}` }],
      seeded: true,
    };
    if (resolved) inc.timeline.push({ at: inc.resolvedAt, event: 'Resolved, photo proof uploaded by crew' });
    incidents.push(inc);
  }
  incidents.sort((x, y) => y.createdAt - x.createdAt);
  return { incidents, seq };
}

export { ZONES, CATEGORIES };
