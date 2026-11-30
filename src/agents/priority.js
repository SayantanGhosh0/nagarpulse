// Priority Agent: explainable 0–100 risk score from hazards, vulnerable sites, weather, crowd signal, duration and recurrence.
import { CATEGORY_BY_ID } from '../data/taxonomy.js';
import { POIS } from '../data/geo.js';
import { haversineM } from '../ml/text.js';

export const LEVELS = [
  { id: 'P1', min: 75, label: 'Critical', color: '#dc2626' },
  { id: 'P2', min: 55, label: 'High', color: '#ea580c' },
  { id: 'P3', min: 35, label: 'Medium', color: '#ca8a04' },
  { id: 'P4', min: 0, label: 'Low', color: '#16a34a' },
];

export function levelFor(score) {
  return LEVELS.find((l) => score >= l.min);
}

export function priorityAgent({ category, hazards = [], urgency = [], durationDays = 0, lat, lng, locality, reportCount = 1, incidentId }, ctx) {
  const cat = CATEGORY_BY_ID[category];
  const factors = [{ label: `Base severity: ${cat.label}`, pts: cat.severity }];
  let hz = 0;
  for (const h of hazards) {
    if (h.cats && !h.cats.includes(category)) continue;
    const pts = Math.min(h.w, 45 - hz);
    if (pts <= 0) break;
    factors.push({ label: `Hazard: ${h.label}`, pts });
    hz += pts;
  }
  const vulnerable = POIS
    .filter((p) => p.kind !== 'crowd' || cat.id === 'garbage' || cat.id === 'encroachment')
    .map((p) => ({ p, d: haversineM(lat, lng, p.lat, p.lng) }))
    .filter((x) => x.d <= 350)
    .sort((a, b) => a.d - b.d)[0];
  if (vulnerable && locality) factors.push({ label: `Within ${Math.round(vulnerable.d)} m of ${vulnerable.p.name}`, pts: vulnerable.p.kind === 'crowd' ? 6 : 10 });
  const w = ctx.weather || {};
  if (cat.rainSensitive && (w.next24hMm || 0) >= 2.5) {
    const mm = w.next24hMm;
    factors.push({ label: `${mm.toFixed(1)} mm rain forecast in next 24 h${w.simulated ? ' (what-if)' : ''}`, pts: mm >= 15 ? 18 : mm >= 7.5 ? 12 : 6 });
  }
  if (reportCount > 1) factors.push({ label: `${reportCount} citizens reported this`, pts: Math.min(15, (reportCount - 1) * 5) });
  if (durationDays >= 1) factors.push({ label: `Pending ~${durationDays} day${durationDays > 1 ? 's' : ''}`, pts: durationDays >= 7 ? 10 : durationDays >= 3 ? 6 : 3 });
  if (locality) {
    const since = ctx.now - 14 * 864e5;
    const recur = ctx.incidents.filter((i) => i.id !== incidentId && i.category === category && i.locality === locality.id && i.createdAt >= since).length;
    if (recur >= 3) factors.push({ label: `Recurring: ${recur} similar issues in ${locality.name} (14 d)`, pts: 8 });
  }
  if (urgency.length) factors.push({ label: `Urgency cue: "${urgency[0]}"`, pts: 5 });
  const hour = new Date(ctx.now).getHours();
  if (cat.id === 'streetlight' && (hour >= 18 || hour < 6)) factors.push({ label: 'Night-time safety window', pts: 6 });
  const score = Math.max(0, Math.min(100, factors.reduce((a, f) => a + f.pts, 0)));
  const level = levelFor(score);
  return { score, level: level.id, label: level.label, color: level.color, factors };
}
