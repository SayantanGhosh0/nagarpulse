// Text utilities: normalisation, language detection, tokenisation and feature extraction.

const HINGLISH_MARKERS = new Set([
  'hai', 'hain', 'h', 'nahi', 'nhi', 'nahin', 'ho', 'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'gaye', 'kar', 'karo', 'karein', 'karwao', 'kiya', 'ke', 'ki', 'ka', 'ko',
  'me', 'mein', 'se', 'par', 'pe', 'bhi', 'aur', 'ek', 'sab', 'log', 'logon', 'kab', 'kya', 'kyun', 'koi', 'bahut', 'bohot', 'bhot', 'din', 'roz', 'abhi', 'jaldi', 'turant',
  'yahan', 'yaha', 'wahan', 'hamare', 'humare', 'hamari', 'humari', 'mere', 'meri', 'apna', 'apne', 'mat', 'tak', 'wala', 'wali', 'wale', 'sadak', 'paani', 'pani', 'kachra',
  'naali', 'nali', 'gadde', 'gaddhe', 'gaddha', 'andhera', 'kutte', 'bhai', 'sahab', 'ji', 'chalu', 'band', 'hua', 'hue', 'hoti', 'hota', 'lekin', 'kuch', 'saaf', 'safai',
  'gandagi', 'mohalla', 'gali', 'chauraha', 'aata', 'aaya', 'aayi', 'raat', 'subah', 'shaam', 'kal', 'parso', 'hafte', 'mahine', 'bacche', 'bachche', 'jagah', 'saamne',
  'paas', 'peeche', 'upar', 'neeche', 'hamesha', 'baar', 'phir', 'fir', 'dekho', 'dekhiye', 'kijiye', 'kripya', 'krupya', 'pareshan', 'pareshani', 'dikkat', 'samasya',
]);

const DEVANAGARI_RE = /[\u0900-\u097F]/g;
const LATIN_RE = /[a-zA-Z]/g;

export function normalize(text) {
  return String(text || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u0964\u0965]/g, ' ') // Hindi danda
    .replace(/[\u200c\u200d]/g, '') // zero-width joiners
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(text) {
  const n = normalize(text);
  return n ? n.split(' ') : [];
}

export function detectLang(text) {
  const s = String(text || '');
  const dev = (s.match(DEVANAGARI_RE) || []).length;
  const lat = (s.match(LATIN_RE) || []).length;
  if (dev > 0 && dev >= lat * 0.5) return 'hi';
  const toks = tokens(s);
  let hits = 0;
  for (const t of toks) if (HINGLISH_MARKERS.has(t)) hits++;
  if (hits >= 2 || (hits >= 1 && toks.length <= 4)) return 'hinglish';
  return 'en';
}

// Light stemming for Roman script so "potholes" ~ "pothole", "dogs" ~ "dog".
function stem(t) {
  if (/[\u0900-\u097F]/.test(t) || t.length < 5) return t;
  return t.replace(/(ings|ing|ies|es|s|ed)$/u, '');
}

export function features(text) {
  const toks = tokens(text);
  const out = [];
  for (const t of toks) out.push('w:' + stem(t));
  for (let i = 0; i < toks.length - 1; i++) out.push('b:' + stem(toks[i]) + '_' + stem(toks[i + 1]));
  for (const t of toks) {
    const s = ` ${t} `;
    for (let n = 3; n <= 5; n++) {
      if (s.length < n) continue;
      for (let i = 0; i + n <= s.length; i++) out.push('c:' + s.slice(i, i + n));
    }
  }
  return out;
}

// Term matcher shared by lexicon / hazard / locality matching.
// Multi-word terms match as whole phrases; single words match whole tokens (prefix match for len >= 4 when allowed).
export function matchTerms(text, terms, { prefix = true } = {}) {
  const norm = ' ' + normalize(text) + ' ';
  const toks = norm.trim().split(' ');
  const hits = [];
  for (const raw of terms) {
    const term = normalize(raw);
    if (!term) continue;
    if (term.includes(' ')) {
      if (norm.includes(' ' + term + ' ') || (prefix && norm.includes(' ' + term))) hits.push(raw);
    } else if (toks.some((t) => t === term || (prefix && term.length >= 4 && t.startsWith(term)))) {
      hits.push(raw);
    }
  }
  return hits;
}

// Extract "since N days" style duration (in days) from text, any language.
export function extractDurationDays(text) {
  const n = normalize(text);
  const wordNums = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, das: 10,
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'दस': 10 };
  const re = /(\d+|one|two|three|four|five|six|seven|ten|ek|do|teen|chaar|char|paanch|panch|das|एक|दो|तीन|चार|पांच|पाँच|छह|सात|दस)\s*(day|days|din|दिन|week|weeks|hafte|hafta|हफ्ते|हफ्ता|सप्ताह|month|months|mahine|mahina|महीने|महीना)/u;
  const m = n.match(re);
  if (m) {
    const num = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : wordNums[m[1]] || 1;
    const unit = m[2];
    const mult = /week|hafte|hafta|हफ्ते|हफ्ता|सप्ताह/u.test(unit) ? 7 : /month|mahine|mahina|महीने|महीना/u.test(unit) ? 30 : 1;
    return Math.min(num * mult, 180);
  }
  if (/\b(a week|week|hafte bhar|ek hafte)\b/u.test(n) || /हफ्ते भर|हफ्ते से/u.test(n)) return 7;
  if (/\b(month|mahine)\b/u.test(n) || /महीने से/u.test(n)) return 30;
  if (/\b(yesterday|kal se)\b/u.test(n) || /कल से/u.test(n)) return 1;
  return 0;
}

// Bag-of-features cosine similarity (used by the de-dup agent).
export function vectorize(text) {
  const v = new Map();
  for (const f of features(text)) if (f.startsWith('c:') || f.startsWith('w:')) v.set(f, (v.get(f) || 0) + 1);
  return v;
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const [k, x] of a) { na += x * x; const y = b.get(k); if (y) dot += x * y; }
  for (const [, y] of b) nb += y * y;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Deterministic hash → [0,1) used for stable jitter / ids.
export function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
