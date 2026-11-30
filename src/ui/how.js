// "How it works": architecture, agents, differentiators and live benchmark summary.
import { AGENTS } from '../agents/orchestrator.js';
import { store } from '../store.js';
import { esc } from './common.js';

let rendered = false;

async function loadBenchmark() {
  try {
    const r = await fetch('benchmark/results.json', { cache: 'no-store' });
    if (!r.ok) throw new Error();
    return await r.json();
  } catch { return null; }
}

export async function renderHow() {
  if (rendered) return;
  rendered = true;
  const el = document.getElementById('how');
  const s = store.model.stats();
  el.innerHTML = `
    <div class="card p-6 bg-gradient-to-br from-slate-900 to-slate-800 text-white">
      <div class="text-xs uppercase tracking-widest text-orange-300 font-semibold">Frontier 06 · The Rise of New India  ×  Frontier 01 · Agentic AI</div>
      <h1 class="text-2xl md:text-3xl font-extrabold mt-1">From a WhatsApp message in Hinglish to a routed, prioritised work order in under 10 ms.</h1>
      <p class="text-slate-300 mt-2 max-w-4xl text-sm">Indore has been named India's cleanest city seven years running, and keeping that title depends on fast civic response. NagarPulse is a multilingual multi-agent AI. It understands complaints in Hindi, English and Hinglish, locates them, merges duplicates, ranks risk with explainable factors (including live rain forecasts), routes them to the right IMC department and crew with an SLA, and replies to the citizen in their own language. The command centre gets live situational awareness, predicted hotspots and a daily AI briefing. It works <b>offline and without any paid API</b>, so it can scale to every Tier-2/3 city in Bharat at near-zero cost.</p>
    </div>
    <div class="grid lg:grid-cols-[1.4fr_1fr] gap-4 mt-4">
      <div class="card p-4"><h3 class="font-bold mb-2">Architecture</h3><a href="docs/diagrams/architecture.png" target="_blank"><img id="arch" src="docs/diagrams/architecture.png" alt="NagarPulse solution architecture" class="w-full rounded-lg border border-slate-200" /></a><div class="text-[11px] text-slate-400 mt-1">More: <a class="underline" href="docs/diagrams/process-flow.png" target="_blank">process flow</a> · <a class="underline" href="docs/diagrams/use-case.png" target="_blank">use-case diagram</a></div></div>
      <div class="card p-4">
        <h3 class="font-bold mb-2">The agent mesh</h3>
        <div class="space-y-2">${AGENTS.map((a) => `<div class="flex gap-2 text-sm"><span class="text-lg">${a.icon}</span><div><b>${a.name}</b><div class="text-xs text-slate-500">${esc(a.role)}</div></div></div>`).join('')}
        <div class="flex gap-2 text-sm"><span class="text-lg">🔮</span><div><b>Insight Agent</b><div class="text-xs text-slate-500">Hotspot prediction (recency × trend × rain) and the commissioner's daily briefing</div></div></div></div>
      </div>
    </div>
    <div class="grid md:grid-cols-3 gap-4 mt-4">
      <div class="card p-4"><h3 class="font-bold mb-1">🧭 What makes it different</h3><ul class="text-sm text-slate-600 list-disc ml-4 space-y-1">
        <li><b>Agentic, not a form</b>: free-text, voice, any language; no category dropdowns.</li>
        <li><b>De-dup at intake</b>: 10 reports of one overflowing drain = 1 work order, with a crowd-severity signal.</li>
        <li><b>Explainable priority</b>: every score is broken down (hazard, school/hospital nearby, rain forecast, recurrence).</li>
        <li><b>Predictive</b>: hotspots for the next 48 h, plus a monsoon what-if for pre-positioning crews.</li>
      </ul></div>
      <div class="card p-4"><h3 class="font-bold mb-1">🔐 Edge-first &amp; sovereign</h3><ul class="text-sm text-slate-600 list-disc ml-4 space-y-1">
        <li>Model trains in the browser in <b>${store.modelTrainMs} ms</b> (${s.features.toLocaleString()} features, ${s.docs} examples).</li>
        <li>PII (phone, e-mail) redacted at intake; no citizen data leaves the device in edge mode.</li>
        <li>LLM is <b>optional</b> (BYOK) and only used for low-confidence cases, with safe fallback.</li>
        <li>Human-in-the-loop corrections retrain the model instantly (online learning).</li>
      </ul></div>
      <div class="card p-4"><h3 class="font-bold mb-1">📈 Benchmark (held-out set)</h3><div id="bench" class="text-sm text-slate-600">Loading…</div></div>
    </div>`;
  const b = await loadBenchmark();
  document.getElementById('bench').innerHTML = b ? `
    <table class="w-full text-xs"><tbody>
      <tr><td>Category accuracy (ensemble)</td><td class="text-right font-bold">${(b.classification.ensemble.accuracy * 100).toFixed(1)}%</td></tr>
      <tr><td>Macro-F1</td><td class="text-right font-bold">${(b.classification.ensemble.macroF1 * 100).toFixed(1)}%</td></tr>
      <tr><td>Hindi / English / Hinglish acc.</td><td class="text-right">${['hi', 'en', 'hinglish'].map((l) => (b.classification.ensemble.byLang[l] * 100).toFixed(0) + '%').join(' / ')}</td></tr>
      <tr><td>Locality extraction accuracy</td><td class="text-right">${(b.geo.accuracy * 100).toFixed(1)}%</td></tr>
      <tr><td>Critical-case recall (P1/P2)</td><td class="text-right">${(b.priority.urgentRecall * 100).toFixed(1)}%</td></tr>
      <tr><td>De-dup F1</td><td class="text-right">${(b.dedup.f1 * 100).toFixed(1)}%</td></tr>
      <tr><td>Pipeline latency p50 / p95</td><td class="text-right">${b.latency.p50.toFixed(2)} / ${b.latency.p95.toFixed(2)} ms</td></tr>
      <tr><td>Throughput (1 CPU core)</td><td class="text-right">${Math.round(b.latency.throughputPerSec).toLocaleString()} reports/s</td></tr>
    </tbody></table><div class="text-[10px] text-slate-400 mt-1">n=${b.n} held-out multilingual complaints · ${esc(b.generatedAt)}</div>` : 'Run <code>npm run bench</code> to generate results.';
}
