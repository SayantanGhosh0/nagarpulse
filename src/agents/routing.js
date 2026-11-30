// Routing Agent: department, zonal office, load-balanced crew, SLA deadline, work order and escalation path.
import { CATEGORY_BY_ID, DEPARTMENTS } from '../data/taxonomy.js';
import { ZONES } from '../data/geo.js';

export function slaHoursFor(category, level) {
  const base = CATEGORY_BY_ID[category].slaHours;
  return { P1: 4, P2: Math.min(base, 12), P3: base, P4: Math.round(base * 1.5) }[level];
}

export function routingAgent({ category, zoneId, priority, existing }, ctx) {
  const cat = CATEGORY_BY_ID[category];
  const dept = DEPARTMENTS[cat.dept];
  const zone = ZONES[zoneId] || ZONES.C;
  const crews = [1, 2, 3].map((n) => `${dept.code}-${zone.id}-0${n}`);
  const load = Object.fromEntries(crews.map((c) => [c, 0]));
  for (const i of ctx.incidents) if (i.status !== 'resolved' && load[i.crew] !== undefined) load[i.crew]++;
  const crew = existing?.crew && load[existing.crew] !== undefined ? existing.crew : crews.sort((a, b) => load[a] - load[b])[0];
  const slaHours = slaHoursFor(category, priority.level);
  const startedAt = existing?.createdAt || ctx.now;
  const slaDue = startedAt + slaHours * 3.6e6;
  const workOrder = existing?.workOrder || `WO-${dept.code}-${zone.id}-${String(ctx.seq()).padStart(5, '0')}`;
  const escalation = priority.level === 'P1'
    ? ['Crew lead (push + call)', `${zone.office}`, `HoD ${dept.name} (SMS)`]
    : priority.level === 'P2' ? ['Crew lead (push)', `${zone.office}`] : ['Crew lead (push)'];
  return { dept, zone, crew, crewLoad: load[crew], slaHours, slaDue, workOrder, escalation };
}
