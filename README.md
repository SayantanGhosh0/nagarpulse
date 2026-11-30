# 🏙️ NagarPulse · नगरपल्स

**Agentic civic intelligence for Indore.** A multilingual, multi-agent AI takes a citizen's WhatsApp, voice or app complaint in Hindi, English or Hinglish. It understands the complaint, locates it, merges duplicates and ranks the risk with explainable factors (including live rain forecasts). It then routes the issue to the right Indore Municipal Corporation (IMC) department and crew with an SLA, and replies to the citizen in their own language. All of this takes under 1 ms, **on-device, with no paid API**.

> Build 2036 Hackathon · **Frontier 06 – The Rise of New India** (civic governance & clean urban infrastructure, starting with Indore) × **Frontier 01 – Applied AI & Agentic Intelligence**

🔗 **Live demo:** https://sayantanghosh0.github.io/nagarpulse/ · 🎬 **[Demo video (narrated, 1080p)](https://sayantanghosh0.github.io/nagarpulse/docs/demo/nagarpulse-demo.webm)** · 📊 [Benchmark report](benchmark/RESULTS.md) · 🗺️ Diagrams: [architecture](docs/diagrams/architecture.png) · [process flow](docs/diagrams/process-flow.png) · [use case](docs/diagrams/use-case.png)

![Citizen reports an open manhole in Hindi; seven agents triage it in ~9 ms](docs/screenshots/01-citizen-hindi-open-manhole.png)

---

## The problem
Indore has been named India's cleanest city seven years in a row (Swachh Survekshan). Keeping that title depends on how fast the city responds to thousands of civic complaints every month. Today:
- Complaints arrive in **Hindi, English and Hinglish**, through apps, WhatsApp, calls and social media, and are often vague ("naali chok hai").
- The **same issue is reported many times**, which wastes crew visits and floods the backlog.
- **Prioritisation is manual.** An open manhole near a school waits in the same queue as a flickering light.
- Officers react after the fact. Nobody **predicts where the next drainage crisis will be** before the rain.

## The solution
NagarPulse is a **mesh of 7 specialised AI agents plus an insight agent**, coordinated by an orchestrator:

| # | Agent | What it does |
|---|---|---|
| 1 | 📥 **Intake** | Detects the language (Devanagari Hindi, Hinglish or English), redacts PII (phone, e-mail), and extracts hazards (open manhole, live wire, dog bite, children at risk, contamination…), urgency and duration ("3 din se") |
| 2 | 🧠 **Classifier** | Combines an on-device multinomial Naive Bayes model (word, bigram and character 3–5-gram features) with a multilingual lexicon across 8 categories. Low-confidence cases go to human review. An optional bring-your-own-key (BYOK) LLM gives a second opinion |
| 3 | 📍 **Geo** | Resolves a GPS pin, or a locality, landmark or point of interest in free text ("खजराना", "56 dukan ke paas"), to coordinates, zone and ward |
| 4 | 🧩 **De-dup** | Merges reports of the same real-world issue using category, distance (300 m), recency (72 h) and text similarity. Ten reports become one work order, and the report count raises severity |
| 5 | ⚖️ **Priority** | Gives an explainable 0–100 score: base severity, hazards, nearby schools or hospitals, the live rain forecast for rain-sensitive issues, crowd signal, duration and recurrence → P1–P4 |
| 6 | 🚚 **Routing** | Picks the IMC department and zonal office, assigns the least-loaded crew, and sets the SLA by priority, the work-order ID and the escalation chain |
| 7 | 💬 **Response** | Replies in the citizen's own language with ticket ID, ETA, a duplicate notice and safety tips |
| + | 🔮 **Insight** | Predicts hotspots for the next 48 h (recency × trend × rain), offers a monsoon what-if, and writes the commissioner's daily briefing |

## What makes it different (USP)
1. **Agentic, not a form.** Citizens never pick a category from a dropdown. They type, talk or forward a WhatsApp message in any of 3 languages.
2. **Duplicates are merged at intake.** One work order per real issue, and many reports means higher priority. Fewer wasted crew visits, a cleaner backlog.
3. **Explainable priority.** Every score lists its reasons, for example "+30 open manhole, +10 within 220 m of a school, +18 rain forecast of 38 mm". That makes it auditable and fair.
4. **Predictive and weather-aware.** Live Open-Meteo forecasts feed both prioritisation and 48-hour hotspot prediction. The monsoon what-if shows which incidents escalate before the rain arrives.
5. **Edge-first and sovereign.** Training (≈13 ms) and inference (<1 ms p50) run inside the browser. Edge mode makes no cloud calls, sends no citizen data off-device and has no per-request cost. An LLM is optional.
6. **Human-in-the-loop online learning.** Each officer correction retrains the model instantly.
7. **Designed for Bharat.** It is a static web app that runs on low-end hardware and offline, and can be cloned to any Tier-2/3 city by swapping one locality file.

## Features
- 📱 **Citizen app** in a chat style (the same UX as WhatsApp): text, 🎙️ voice (Web Speech API, `hi-IN`) and a 📍 GPS pin. Samples cover all three languages.
- 🧠 **Live reasoning trace**: each agent's decision and latency is shown as it happens.
- 🎫 **Ticket and work order**: department, crew, SLA countdown, escalation chain and a priority breakdown.
- 🛰️ **Command centre**: live map coloured by priority, KPIs (open incidents, P1s, duplicates merged, on-time SLA, average resolution time), category, trend and department/SLA charts.
- 🔮 **Predicted hotspots** for the next 48 h, plus a 🌧️ **monsoon what-if** that re-prioritises every open incident.
- 🧾 **AI daily briefing** for the Municipal Commissioner, from templates or polished by an LLM.
- 📡 **Simulated live city feed**: realistic multilingual complaints stream through the pipeline.
- 🧑‍⚖️ **Human review queue**: confirm or correct the AI, and the model retrains on-device.
- 🗂️ **Incident drawer**: everything citizens said, the priority breakdown, routing, agent trace and timeline, with Start work / Resolve / Re-classify actions.
- ⚙️ **Settings**: edge-only by default. Optional BYOK Gemini, OpenAI or any OpenAI-compatible endpoint, with timeouts and a safe fallback.

## Screenshots
| Citizen app (Hinglish, live wire → P1) | Command centre |
|---|---|
| ![Citizen](docs/screenshots/02-citizen-hinglish-live-wire.png) | ![Command centre](docs/screenshots/04-command-centre.png) |
| **Monsoon what-if + AI briefing** | **Explainable incident drawer** |
| ![What-if](docs/screenshots/06-monsoon-whatif-briefing.png) | ![Drawer](docs/screenshots/08-incident-drawer-explainability.png) |

## Architecture
![NagarPulse architecture](docs/diagrams/architecture.png)

<details><summary>Mermaid version</summary>

```mermaid
flowchart TB
  subgraph CH["Citizen channels · Hindi / English / Hinglish"]
    direction LR
    A1["📱 App / PWA"] ~~~ A2["💬 WhatsApp / SMS"] ~~~ A3["🎙️ Voice"] ~~~ A4["☎️ 311 call-centre"]
  end
  subgraph EDGE["NagarPulse agent mesh · on-device / edge · ~1 ms per report"]
    direction LR
    I["📥 Intake"] --> C["🧠 Classifier"] --> G["📍 Geo"] --> D["🧩 De-dup"] --> P["⚖️ Priority"] --> R["🚚 Routing"] --> S["💬 Response"]
  end
  subgraph OPS["IMC Command Centre"]
    direction LR
    M["🗺️ Live map + KPIs"] ~~~ H["🔮 Hotspot prediction"] ~~~ B["🧾 AI daily briefing"] ~~~ Q["🧑‍⚖️ Human review"]
  end
  W[("☁️ Open-Meteo rain forecast")]
  LLM[("✨ Optional BYOK LLM")]
  CH ==> I
  S ==>|ticket · ETA · safety tip| CH
  R ==> OPS
  W -.-> P
  W -.-> H
  LLM -.->|low confidence only| C
  Q -.->|online learning| C
```
</details>

![Process flow](docs/diagrams/process-flow.png)

## Benchmark (held-out multilingual set, n = 160)
The test set was written **independently of the training corpus**, by a separate author and process. It covers 8 categories with roughly one third each of English, Hindi (Devanagari) and Hinglish, and includes typos, code-mixing and ambiguous cases. The benchmark runs the **same ES modules the browser runs** (`npm run bench`).

| Metric | Result |
|---|---|
| Category accuracy: **ensemble** (Naive Bayes only / lexicon only) | **90.6%** (88.1% / 75.0%) |
| Macro-F1 (ensemble) | 90.7% |
| Accuracy by language, English / Hindi / Hinglish | 91.1% / 91.1% / 89.6% |
| Locality extraction accuracy (incl. "no locality" cases) | 99.4% |
| False locality when none is mentioned | 0.0% |
| Critical-case recall: hazards ranked P1/P2, daytime ¹ | 97.5% (first run: 67.5%) |
| False-critical rate: non-hazard ranked P1 | 0.0% |
| De-dup precision / recall / F1 (cross-lingual paraphrases) | 100% / 96.9% / 98.4% |
| Full 7-agent pipeline latency p50 / p95 | 0.65 ms / 0.93 ms |
| Throughput (single thread, laptop) | ~1,460 reports / second |
| Model size / training time | 15k features · ≈13 ms in-browser |
| API cost in edge mode | ₹0 |

¹ The hazard vocabulary was expanded once after the first run (general inflections such as "bit", "गिर गई", "typhoid"), so treat 97.5% as optimistic. Priority is evaluated at 12:00 so the run is reproducible; at night, streetlight complaints get an extra safety bonus. Full details, per-category scores and the ablation are in [benchmark/RESULTS.md](benchmark/RESULTS.md).

## Tech stack
- **Frontend:** vanilla JavaScript ES modules (no build step), Tailwind CSS, Leaflet + OpenStreetMap, Chart.js (diagrams are HTML/CSS rendered to PNG with Playwright)
- **AI / ML (on-device):** custom multinomial Naive Bayes over word, bigram and char-n-gram features; a multilingual lexicon ensemble; rule- and geo-based agents; Web Speech API for Hindi/English voice
- **Data and APIs:** Open-Meteo forecast API (free, no key); optional BYOK LLM (Gemini or OpenAI-compatible)
- **Tooling:** Node.js benchmark harness, Playwright + Chrome DevTools screencast + ffmpeg (screenshots and the narrated 1080p demo video, with a macOS `say` voice-over)
- **Hosting:** GitHub Pages (static, zero servers). In production the same agents run as stateless edge functions behind a WhatsApp Business API webhook.

## Run locally
```bash
git clone https://github.com/SayantanGhosh0/nagarpulse.git
cd nagarpulse
npm start            # python3 -m http.server 8080  → open http://localhost:8080
npm run bench        # regenerate benchmark/results.json + RESULTS.md
npm i && npm run capture   # optional: screenshots via Playwright + local Chrome (server must be running)
npm run diagrams           # optional: render docs/diagrams.html → PNG
pip3 install imageio-ffmpeg && FFMPEG=$(python3 -c 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())') npm run demo   # optional: re-record the narrated 1080p demo (macOS voice-over)
```
No build step, no API keys and no backend are needed.

## Project structure
```
index.html, assets/app.css     UI shell (Citizen · Command Centre · How it works)
src/agents/                    orchestrator + intake, classifier, geo, dedup, priority, routing, response, insight
src/ml/                        text normalisation (Devanagari-aware), features, Naive Bayes, similarity
src/data/                      Indore localities/POIs/zones, taxonomy + lexicons, training corpus, seeded history
src/services/                  Open-Meteo weather, optional BYOK LLM adapter
src/ui/                        citizen app, command centre, how-it-works
benchmark/                     held-out test set, runner, results
scripts/                       Playwright capture + demo recorder
```

## Responsible AI and privacy
- PII is redacted at intake. Edge mode keeps all data in the browser (`localStorage`).
- Every priority decision is explainable, and low-confidence decisions go to a human.
- The LLM is opt-in, the key stays in the user's browser, and every call has a timeout and an edge fallback.

## Roadmap
WhatsApp Business API and IMC 311 integration · photo evidence with on-device vision (pothole/garbage detection) · crew mobile app with geo-tagged proof of resolution · ward-level budgets and contractor scorecards · Malwi/Marathi language packs · federated learning across Madhya Pradesh cities (Bhopal, Jabalpur, Gwalior, Ujjain).

## Notes
A hackathon prototype. Locality coordinates are approximate, service zones are illustrative (IMC actually has 19 zones and 85 wards), and the historical incidents are synthetic. Not affiliated with Indore Municipal Corporation.

MIT License © 2026 Sayantan Ghosh
