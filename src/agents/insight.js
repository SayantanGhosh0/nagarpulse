// Insight Agent: predicts next-48h hotspots and writes the commissioner's daily briefing.
import { CATEGORY_BY_ID, DEPARTMENTS } from '../data/taxonomy.js';
import { LOCALITY_BY_ID } from '../data/geo.js';

const DAY = 864e5;

export function predictHotspots(incidents, weather, now, topN = 6) {
  const agg = new Map();
  for (const i of incidents) {
    if (!i.locality) continue;
    const age = now - i.createdAt;
    if (age > 14 * DAY) continue;
    const key = i.locality + '|' + i.category;
    const a = agg.get(key) || { locality: i.locality, category: i.category, recent: 0, prev: 0, open: 0, p1: 0 };
    if (age <= 7 * DAY) a.recent += i.reportCount; else a.prev += i.reportCount;
    if (i.status !== 'resolved') a.open++;
    if (i.priority.level === 'P1') a.p1++;
    agg.set(key, a);
  }
  const rain48 = (weather && weather.next48hMm) || 0;
  const out = [];
  for (const a of agg.values()) {
    const cat = CATEGORY_BY_ID[a.category];
    const trend = (a.recent + 1) / (a.prev + 1);
    const rainBoost = cat.rainSensitive ? 1 + Math.min(1, rain48 / 25) : 1;
    const risk = (a.recent * 0.6 + a.open * 0.9 + a.p1 * 0.8) * rainBoost * Math.sqrt(Math.min(3, Math.max(0.5, trend)));
    const reasons = [`${a.recent} reports in 7 d`];
    if (trend >= 1.3) reasons.push(`↑${Math.round((trend - 1) * 100)}% vs previous week`);
    if (a.open) reasons.push(`${a.open} still open`);
    if (cat.rainSensitive && rain48 >= 2.5) reasons.push(`${rain48.toFixed(0)} mm rain in 48 h`);
    out.push({ ...a, risk, trend, reasons, loc: LOCALITY_BY_ID[a.locality], cat });
  }
  out.sort((x, y) => y.risk - x.risk);
  const max = out[0] ? out[0].risk : 1;
  return out.slice(0, topN).map((h) => ({ ...h, riskPct: Math.round((h.risk / max) * 100) }));
}

export function computeKpis(incidents, now) {
  const open = incidents.filter((i) => i.status !== 'resolved');
  const today = incidents.filter((i) => now - i.createdAt <= DAY);
  const reportsToday = today.reduce((a, i) => a + i.reportCount, 0);
  const resolved = incidents.filter((i) => i.status === 'resolved' && i.resolvedAt);
  const avgResH = resolved.length ? resolved.reduce((a, i) => a + (i.resolvedAt - i.createdAt), 0) / resolved.length / 3.6e6 : 0;
  const breached = open.filter((i) => now > i.slaDue).length;
  const onTime = resolved.filter((i) => i.resolvedAt <= i.slaDue).length;
  const slaPct = resolved.length ? Math.round((onTime / resolved.length) * 100) : 100;
  const totalReports = incidents.reduce((a, i) => a + i.reportCount, 0);
  const merged = totalReports - incidents.length;
  return {
    open: open.length, p1: open.filter((i) => i.priority.level === 'P1').length, breached, slaPct, avgResH,
    reportsToday, incidentsToday: today.length, merged, totalReports, review: open.filter((i) => i.needsReview).length,
  };
}

export function generateBriefing(incidents, weather, now) {
  const k = computeKpis(incidents, now);
  const hot = predictHotspots(incidents, weather, now, 3);
  const open = incidents.filter((i) => i.status !== 'resolved');
  const critical = open.filter((i) => i.priority.level === 'P1').sort((a, b) => b.priority.score - a.priority.score).slice(0, 3);
  const byDept = {};
  for (const i of open) byDept[i.dept.code] = (byDept[i.dept.code] || 0) + 1;
  const busiest = Object.entries(byDept).sort((a, b) => b[1] - a[1])[0];
  const breachByDept = {};
  for (const i of open.filter((x) => now > x.slaDue)) breachByDept[i.dept.code] = (breachByDept[i.dept.code] || 0) + 1;
  const worstBreach = Object.entries(breachByDept).sort((a, b) => b[1] - a[1])[0];
  const rain = (weather && weather.next24hMm) || 0;
  const bullets = [];
  bullets.push(`Last 24 h: ${k.reportsToday} citizen reports → ${k.incidentsToday} unique incidents. ${k.merged} duplicate reports merged overall, saving about ${k.merged} redundant crew visits.`);
  if (critical.length) bullets.push(`${k.p1} critical (P1) incidents open. Top: ${critical.map((c) => `${c.id} ${CATEGORY_BY_ID[c.category].label} @ ${LOCALITY_BY_ID[c.locality]?.name || 'unknown'} (score ${c.priority.score})`).join('; ')}.`);
  bullets.push(`SLA: ${k.slaPct}% of resolved incidents closed on time; ${k.breached} open incidents past deadline${worstBreach ? `, most in ${DEPARTMENTS[worstBreach[0]].name} (${worstBreach[1]})` : ''}.`);
  if (busiest) bullets.push(`Heaviest backlog: ${DEPARTMENTS[busiest[0]].name} with ${busiest[1]} open incidents. Consider shifting one standby crew.`);
  if (hot.length) bullets.push(`Predicted hotspots (48 h): ${hot.map((h) => `${h.loc.name} · ${h.cat.label} (${h.reasons.join(', ')})`).join('; ')}.`);
  bullets.push(rain >= 2.5
    ? `Weather: ${rain.toFixed(1)} mm rain expected in 24 h${weather.simulated ? ' (what-if scenario)' : ''}. Pre-position drainage de-silting crews and fogging teams in the hotspots above.`
    : `Weather: dry next 24 h (${weather && weather.source ? weather.source : 'forecast'}). Good window for pothole patching and drain de-silting.`);
  if (k.review) bullets.push(`${k.review} low-confidence classifications are waiting in the review queue. Each correction retrains the on-device model instantly.`);
  return { title: `Daily briefing, ${new Date(now).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`, bullets, kpis: k };
}
