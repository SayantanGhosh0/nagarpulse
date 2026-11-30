// Classifier Agent: ensemble of on-device Naive Bayes + multilingual lexicon, optional LLM second opinion.
import { matchTerms } from '../ml/text.js';
import { CATEGORIES } from '../data/taxonomy.js';
import { llmClassify } from '../services/llm.js';

export function lexiconScores(text) {
  const scores = {};
  const hits = {};
  let total = 0;
  for (const c of CATEGORIES) {
    const h = matchTerms(text, c.lexicon);
    const s = h.reduce((a, t) => a + (t.includes(' ') ? 2 : 1), 0);
    if (s) { scores[c.id] = s; hits[c.id] = h; total += s; }
  }
  return { scores, hits, total };
}

// mode: 'ensemble' | 'nb' | 'lexicon' (the latter two are used by the benchmark ablation)
export function classifyEdge(text, model, mode = 'ensemble') {
  const nb = model.predict(text);
  const lex = lexiconScores(text);
  const pNb = Object.fromEntries(nb.map((x) => [x.label, x.p]));
  const wLex = mode === 'nb' ? 0 : mode === 'lexicon' ? 1 : lex.total > 0 ? 0.4 : 0;
  const combined = CATEGORIES.map((c) => {
    const pl = lex.total ? (lex.scores[c.id] || 0) / lex.total : 1 / CATEGORIES.length;
    return { label: c.id, p: (1 - wLex) * (pNb[c.id] || 0) + wLex * pl };
  }).sort((a, b) => b.p - a.p);
  const [top, second] = combined;
  return {
    category: top.label,
    confidence: top.p,
    margin: top.p - (second ? second.p : 0),
    top3: combined.slice(0, 3),
    nbTop: nb[0],
    lexHits: lex.hits[top.label] || [],
    lexTotal: lex.total,
  };
}

export async function classifierAgent(intake, ctx) {
  const edge = classifyEdge(intake.text, ctx.model);
  let result = { ...edge, method: 'Edge ensemble (Naive Bayes + lexicon)', llm: null };
  result.needsReview = edge.confidence < 0.5 || edge.margin < 0.12;
  if (ctx.llm && ctx.llm.key && result.needsReview) {
    const llm = await llmClassify(intake.text, ctx.llm);
    if (llm.ok && CATEGORIES.some((c) => c.id === llm.category)) {
      result = { ...result, category: llm.category, confidence: Math.max(edge.confidence, llm.confidence || 0.7), method: `LLM assist (${ctx.llm.provider})`, llm, needsReview: false };
    } else {
      result.llm = { ok: false, error: llm.error || 'invalid output', fallback: 'edge' };
    }
  }
  return result;
}
