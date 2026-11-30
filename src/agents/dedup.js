// De-duplication Agent: merges reports of the same real-world issue (category + proximity + recency + text similarity).
import { haversineM, vectorize, cosine } from '../ml/text.js';

export const DEDUP = { radiusM: 300, windowH: 72, threshold: 0.5 };

export function dedupAgent(intake, cls, geo, ctx) {
  if (geo.method === 'none') return { duplicate: false, reason: 'Location unknown, cannot match safely', candidates: 0 };
  const v = vectorize(intake.text);
  let best = null;
  let candidates = 0;
  for (const inc of ctx.incidents) {
    if (inc.status === 'resolved' || inc.category !== cls.category) continue;
    const ageH = (ctx.now - inc.updatedAt) / 3.6e6;
    if (ageH > DEDUP.windowH || ageH < -1) continue;
    const d = haversineM(geo.lat, geo.lng, inc.lat, inc.lng);
    if (d > DEDUP.radiusM) continue;
    candidates++;
    const sim = Math.max(...inc.reports.slice(-5).map((r) => cosine(v, vectorize(r.text))));
    const score = 0.55 * (1 - d / DEDUP.radiusM) + 0.25 * Math.max(0, 1 - ageH / DEDUP.windowH) + 0.2 * sim + 0.1;
    if (!best || score > best.score) best = { inc, d, sim, ageH, score };
  }
  if (best && best.score >= DEDUP.threshold) {
    return {
      duplicate: true, incidentId: best.inc.id, distanceM: Math.round(best.d), similarity: +best.sim.toFixed(2), score: +best.score.toFixed(2), candidates,
      reason: `Same ${cls.category} issue ${Math.round(best.d)} m away, updated ${best.ageH.toFixed(1)} h ago (text sim ${best.sim.toFixed(2)})`,
    };
  }
  return { duplicate: false, candidates, reason: candidates ? `Closest candidate below threshold (${best ? best.score.toFixed(2) : '–'})` : 'No open incident of this type nearby' };
}
