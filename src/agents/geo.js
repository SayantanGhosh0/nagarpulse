// Geo Agent: resolves GPS pins or free-text mentions (localities, landmarks, POIs) to coordinates, zone and ward.
import { LOCALITIES, LOCALITY_BY_ID, POIS, ZONES, CITY } from '../data/geo.js';
import { matchTerms, haversineM, hash01, normalize } from '../ml/text.js';

export function nearestLocality(lat, lng) {
  let best = null;
  for (const L of LOCALITIES) {
    const d = haversineM(lat, lng, L.lat, L.lng);
    if (!best || d < best.d) best = { L, d };
  }
  return best;
}

function jitter(lat, lng, seed, maxM) {
  const r = hash01(seed) * maxM;
  const a = hash01(seed + '#') * Math.PI * 2;
  return [lat + (r * Math.cos(a)) / 111320, lng + (r * Math.sin(a)) / (111320 * Math.cos((lat * Math.PI) / 180))];
}

function extractLandmark(text) {
  const n = String(text);
  const m = n.match(/near (?:the )?([A-Za-z0-9 .'-]{3,40}?)(?:[,.!]| since| for| from| is| are| has|$)/i)
    || n.match(/([A-Za-z0-9 .'-]{3,30}?) ke (?:paas|pass|samne|saamne)/i)
    || n.match(/([\u0900-\u097F0-9 ]{2,30}?) के (?:पास|सामने)/u);
  if (!m) return null;
  const stop = new Set(['में', 'की', 'का', 'के', 'पर', 'से', 'me', 'mein', 'ki', 'ka', 'ke', 'par', 'pe', 'se', 'the', 'a', 'wali', 'wale', 'wala']);
  const words = m[1].trim().split(/\s+/).slice(-3);
  while (words.length > 1 && stop.has(words[0].toLowerCase())) words.shift();
  return words.join(' ');
}

export function locateText(text) {
  const locHits = [];
  for (const L of LOCALITIES) {
    const hits = matchTerms(text, [L.name, L.hi, ...L.aliases], { prefix: false });
    if (hits.length) locHits.push({ L, len: Math.max(...hits.map((h) => normalize(h).length)), hit: hits[0] });
  }
  locHits.sort((a, b) => b.len - a.len);
  const poiHits = POIS.filter((p) => p.aliases.length && matchTerms(text, p.aliases, { prefix: false }).length);
  return { loc: locHits[0] || null, poi: poiHits[0] || null };
}

export function geoAgent(input, intake) {
  const text = intake.text;
  const landmark = extractLandmark(text);
  if (Number.isFinite(input.lat) && Number.isFinite(input.lng)) {
    const near = nearestLocality(input.lat, input.lng);
    return {
      lat: input.lat, lng: input.lng, locality: near.L, zone: ZONES[near.L.zone], ward: near.L.ward,
      method: 'gps', confidence: near.d < 2500 ? 0.95 : 0.6, landmark,
      note: `GPS pin, ${Math.round(near.d)} m from ${near.L.name} centroid`,
    };
  }
  const { loc, poi } = locateText(text);
  if (poi) {
    const L = loc ? loc.L : nearestLocality(poi.lat, poi.lng).L;
    const [lat, lng] = jitter(poi.lat, poi.lng, text, 60);
    return { lat, lng, locality: L, zone: ZONES[L.zone], ward: L.ward, method: 'text', confidence: 0.85, landmark: landmark || poi.name, poi: poi.name, note: `Landmark "${poi.name}" matched` };
  }
  if (loc) {
    const [lat, lng] = jitter(loc.L.lat, loc.L.lng, text, 80);
    return { lat, lng, locality: loc.L, zone: ZONES[loc.L.zone], ward: loc.L.ward, method: 'text', confidence: 0.8, landmark, note: `Locality "${loc.hit}" matched` };
  }
  return {
    lat: CITY.center[0], lng: CITY.center[1], locality: null, zone: null, ward: null,
    method: 'none', confidence: 0.1, landmark, needsLocation: true, note: 'No location found, citizen asked to share a pin',
  };
}

export { LOCALITY_BY_ID };
