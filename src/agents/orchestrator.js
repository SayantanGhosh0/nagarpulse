// Orchestrator: runs the agent pipeline, records an explainable trace, and creates or updates incidents.
import { intakeAgent } from './intake.js';
import { classifierAgent } from './classifier.js';
import { geoAgent } from './geo.js';
import { dedupAgent } from './dedup.js';
import { priorityAgent } from './priority.js';
import { routingAgent } from './routing.js';
import { responseAgent } from './response.js';
import { CATEGORY_BY_ID, HAZARD_CUES } from '../data/taxonomy.js';

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export const AGENTS = [
  { id: 'intake', name: 'Intake Agent', icon: '📥', role: 'Detects language, redacts PII, extracts hazards, urgency and duration' },
  { id: 'classifier', name: 'Classifier Agent', icon: '🧠', role: 'On-device Naive Bayes + multilingual lexicon ensemble (optional LLM second opinion)' },
  { id: 'geo', name: 'Geo Agent', icon: '📍', role: 'Resolves GPS pin / locality / landmark → coordinates, zone, ward' },
  { id: 'dedup', name: 'De-dup Agent', icon: '🧩', role: 'Merges reports of the same issue (category + distance + recency + text similarity)' },
  { id: 'priority', name: 'Priority Agent', icon: '⚖️', role: 'Explainable risk score: hazards, schools/hospitals, rain forecast, crowd signal, recurrence' },
  { id: 'routing', name: 'Routing Agent', icon: '🚚', role: 'Department, zonal office, load-balanced crew, SLA deadline, escalation path' },
  { id: 'response', name: 'Response Agent', icon: '💬', role: "Replies to the citizen in their own language with ticket, ETA and safety tips" },
];

const applicable = (hazards, category) => hazards.filter((h) => { const cue = HAZARD_CUES.find((c) => c.label === h.label); return !cue.cats || cue.cats.includes(category); }).map((h) => h.label);

export function makeIncidentId(now, n) {
  const d = new Date(now);
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `NP-${ymd}-${String(n).padStart(4, '0')}`;
}

export async function processReport(input, ctx) {
  const trace = [];
  const run = async (id, fn, summarize) => {
    const t = clock();
    const out = await fn();
    const meta = AGENTS.find((a) => a.id === id);
    trace.push({ id, name: meta.name, icon: meta.icon, ms: +(clock() - t).toFixed(2), summary: summarize(out), out });
    return out;
  };
  const t0 = clock();
  const now = ctx.now;

  const intake = await run('intake', () => intakeAgent(input), (o) =>
    `${o.langLabel}; ${o.hazards.length ? 'hazards: ' + o.hazards.map((h) => h.label).join(', ') : 'no hazards'}${o.durationDays ? `; pending ~${o.durationDays} d` : ''}${o.piiRedacted ? '; PII redacted' : ''}`);

  const cls = await run('classifier', () => classifierAgent(intake, ctx), (o) =>
    `${CATEGORY_BY_ID[o.category].label} (${Math.round(o.confidence * 100)}% conf)${o.needsReview ? ', flagged for human review' : ''}${o.lexHits.length ? `; keywords: ${o.lexHits.slice(0, 3).join(', ')}` : ''}`);

  const geo = await run('geo', () => geoAgent(input, intake), (o) =>
    o.locality ? `${o.locality.name} · ${o.zone.name} zone · ward ${o.ward} (${o.method === 'gps' ? 'GPS' : 'text'})${o.landmark ? `; landmark: ${o.landmark}` : ''}` : 'Location not found, asking citizen for a pin');

  const dedup = await run('dedup', () => dedupAgent(intake, cls, geo, ctx), (o) =>
    o.duplicate ? `Duplicate → merged into ${o.incidentId} (${o.distanceM} m, sim ${o.similarity})` : `New incident (${o.reason})`);

  const report = { id: `R${ctx.seq()}`, text: intake.text, lang: intake.lang, channel: intake.channel, at: now, lat: geo.lat, lng: geo.lng };
  let incident;
  let merged = false;
  if (dedup.duplicate) {
    incident = ctx.incidents.find((i) => i.id === dedup.incidentId);
    incident.reports.push(report);
    incident.reportCount = incident.reports.length;
    incident.updatedAt = now;
    incident.hazards = [...new Set([...incident.hazards, ...applicable(intake.hazards, incident.category)])];
    incident.timeline.push({ at: now, event: `Duplicate report merged (${incident.reportCount} total)` });
    merged = true;
  } else {
    incident = {
      id: makeIncidentId(now, ctx.seq()),
      category: cls.category, confidence: +cls.confidence.toFixed(3), top3: cls.top3, needsReview: cls.needsReview, method: cls.method,
      locality: geo.locality ? geo.locality.id : null, zoneId: geo.zone ? geo.zone.id : null, ward: geo.ward, lat: geo.lat, lng: geo.lng, geoMethod: geo.method, landmark: geo.landmark || null,
      hazards: applicable(intake.hazards, cls.category), lang: intake.lang, durationDays: intake.durationDays,
      status: 'open', createdAt: now, updatedAt: now, resolvedAt: null,
      reports: [report], reportCount: 1,
      timeline: [{ at: now, event: `Reported via ${intake.channel}` }],
    };
  }

  const allHazards = HAZARD_CUES.filter((h) => incident.hazards.includes(h.label));
  const priority = await run('priority', () => priorityAgent({
    category: incident.category, hazards: allHazards, urgency: intake.urgency, durationDays: Math.max(intake.durationDays, incident.durationDays || 0),
    lat: incident.lat, lng: incident.lng, locality: geo.locality, reportCount: incident.reportCount, incidentId: incident.id,
  }, ctx), (o) => `${o.level} ${o.label} · score ${o.score} (${o.factors.slice(1).map((f) => f.label).slice(0, 3).join('; ') || 'baseline'})`);
  const prevLevel = incident.priority && incident.priority.level;
  incident.priority = priority;
  if (merged && prevLevel && prevLevel !== priority.level) incident.timeline.push({ at: now, event: `Priority ${prevLevel} → ${priority.level}` });

  const routing = await run('routing', () => routingAgent({ category: incident.category, zoneId: incident.zoneId, priority, existing: merged ? incident : null }, ctx), (o) =>
    `${o.dept.name} → crew ${o.crew} (${o.zone.office}); SLA ${o.slaHours} h; ${o.workOrder}`);
  Object.assign(incident, { dept: routing.dept, crew: routing.crew, workOrder: routing.workOrder, slaHours: routing.slaHours, slaDue: routing.slaDue, escalation: routing.escalation });
  if (!merged) {
    incident.timeline.push({ at: now, event: `Routed to ${routing.dept.name}, crew ${routing.crew}, SLA ${routing.slaHours} h` });
    ctx.incidents.unshift(incident);
  }

  const reply = await run('response', () => responseAgent({ lang: intake.lang, incident, merged, geo, hazards: allHazards }), (o) => `Reply drafted in ${o.lang === 'hi' ? 'Hindi' : o.lang === 'hinglish' ? 'Hinglish' : 'English'}`);
  incident.lastTrace = trace.map(({ id, name, icon, ms, summary }) => ({ id, name, icon, ms, summary }));

  return { incident, merged, trace, reply, totalMs: +(clock() - t0).toFixed(2), report };
}
