// Intake Agent: language detection, PII redaction, hazard / urgency / duration extraction.
import { detectLang, matchTerms, extractDurationDays, tokens } from '../ml/text.js';
import { HAZARD_CUES, URGENCY_CUES } from '../data/taxonomy.js';

const PHONE_RE = /(\+?91[\s-]?)?[6-9]\d{9}\b/g;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;

export function intakeAgent(input) {
  const original = String(input.text || '').trim();
  const text = original.replace(PHONE_RE, '[phone]').replace(EMAIL_RE, '[email]');
  const lang = detectLang(text);
  const hazards = HAZARD_CUES
    .map((h) => ({ label: h.label, w: h.w, hits: matchTerms(text, h.k, { prefix: false }) }))
    .filter((h) => h.hits.length);
  const urgency = matchTerms(text, URGENCY_CUES, { prefix: false });
  const durationDays = extractDurationDays(text);
  return {
    text,
    lang,
    langLabel: { en: 'English', hi: 'Hindi (Devanagari)', hinglish: 'Hinglish (Romanised Hindi)' }[lang],
    piiRedacted: text !== original,
    hazards,
    urgency,
    durationDays,
    words: tokens(text).length,
    channel: input.channel || 'app',
  };
}
