// Optional bring-your-own-key LLM adapter (Gemini or any OpenAI-compatible endpoint).
// The key lives only in the user's browser (localStorage). Every call has a timeout and falls back to the edge models.
import { CATEGORIES } from '../data/taxonomy.js';

async function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('LLM timeout')), ms); });
  try { return await Promise.race([promise, timeout]); } finally { clearTimeout(t); }
}

async function complete(prompt, cfg, { json = false } = {}) {
  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-1.5-flash';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, ...(json ? { responseMimeType: 'application/json' } : {}) } }),
    });
    if (!res.ok) throw new Error('Gemini HTTP ' + res.status);
    const j = await res.json();
    return j.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
  const base = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({ model: cfg.model || 'gpt-4o-mini', temperature: 0.2, messages: [{ role: 'user', content: prompt }], ...(json ? { response_format: { type: 'json_object' } } : {}) }),
  });
  if (!res.ok) throw new Error('LLM HTTP ' + res.status);
  const j = await res.json();
  return j.choices?.[0]?.message?.content || '';
}

export async function llmClassify(text, cfg) {
  const cats = CATEGORIES.map((c) => `${c.id}: ${c.label}`).join('; ');
  const prompt = `You triage municipal complaints for Indore Municipal Corporation. Complaint (may be Hindi, English or Hinglish): """${text}"""\nCategories: ${cats}.\nReturn JSON {"category": "<id>", "confidence": <0-1>, "reason": "<short>"}.`;
  try {
    const out = await withTimeout(complete(prompt, cfg, { json: true }), 8000);
    const j = JSON.parse(out.replace(/^```(json)?|```$/g, '').trim());
    return { ok: true, category: j.category, confidence: Number(j.confidence) || 0.7, reason: j.reason };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}

export async function llmBriefing(briefing, cfg) {
  const prompt = `Rewrite this municipal operations briefing for the Indore Municipal Commissioner as 5 crisp, actionable bullet points (plain text, each starting with "- "). Keep all numbers exact.\n\n${briefing.bullets.join('\n')}`;
  try {
    const out = await withTimeout(complete(prompt, cfg), 12000);
    const bullets = out.split('\n').map((l) => l.replace(/^[-*•\d.\s]+/, '').trim()).filter(Boolean);
    return bullets.length ? { ok: true, bullets } : { ok: false, error: 'empty' };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}
