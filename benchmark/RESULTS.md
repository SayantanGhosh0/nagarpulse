# NagarPulse benchmark results

Generated 2026-11-30T17:17:49.548Z on Node v25.6.1. The benchmark runs the **same ES modules the browser runs**, with no network and no LLM.

The held-out set has **160 multilingual complaints** (≈⅓ English, ⅓ Hindi in Devanagari, ⅓ Hinglish). It was written independently of the training corpus and includes typos, code-mixing and deliberately ambiguous cases.

## Model
| | |
|---|---|
| Model | Multinomial Naive Bayes (word + bigram + char 3-5-gram) + multilingual lexicon ensemble |
| Training examples | 288 |
| Features | 15,053 |
| Training time | 12.8 ms (on-device, at page load) |

## Category classification (8 classes)
| Method | Accuracy | Macro-F1 | English | Hindi | Hinglish |
|---|---|---|---|---|---|
| Lexicon only (keyword rules) | 75.0% | 74.6% | 82.1% | 71.4% | 70.8% |
| Naive Bayes only | 88.1% | 88.2% | 87.5% | 89.3% | 87.5% |
| **Ensemble (NagarPulse)** | 90.6% | 90.7% | 91.1% | 91.1% | 89.6% |

Human-in-the-loop: 8.1% of cases are flagged for officer review (low confidence). These flagged cases contain **40.0% of all ensemble errors**, so those mistakes reach an officer before any crew is dispatched. In production, the optional LLM second opinion would also review the flagged cases.

### Per-category (ensemble)
| Category | Precision | Recall | F1 | n |
|---|---|---|---|---|
| Garbage & Sanitation | 81.0% | 85.0% | 82.9% | 20 |
| Drainage & Sewer | 95.0% | 95.0% | 95.0% | 20 |
| Water Supply | 90.0% | 90.0% | 90.0% | 20 |
| Roads & Potholes | 78.3% | 90.0% | 83.7% | 20 |
| Streetlights | 100.0% | 90.0% | 94.7% | 20 |
| Stray Animals | 94.4% | 85.0% | 89.5% | 20 |
| Encroachment | 100.0% | 90.0% | 94.7% | 20 |
| Public Health & Mosquitoes | 90.9% | 100.0% | 95.2% | 20 |

## Geo agent (locality extraction from free text)
| Metric | Value |
|---|---|
| Overall locality accuracy (incl. "no locality") | 99.4% |
| Recall when a locality is mentioned (n=98) | 99.0% |
| False locality rate when none mentioned (n=62) | 0.0% |

## Priority agent (safety-critical detection)
| Metric | Value |
|---|---|
| Critical-case recall: hazard complaints ranked P1/P2, daytime (n=40) | 97.5% |
| False-critical rate: non-hazard complaints ranked P1 (n=120) | 0.0% |
| Priority distribution | P1: 20, P2: 24, P3: 91, P4: 25 |

> Transparency note: the first benchmark run scored **67.5%** critical-case recall. We then expanded the hazard vocabulary once, adding general terms and inflections such as "bit", "son", "गिर गई", "typhoid", "leaning pole" and "ढक्कन टूटा", and limited the animal-attack cue to animal complaints. That pass was informed by the test-set misses, so treat the current figure as optimistic. The false-critical rate stayed at 0%. Priority is evaluated at 12:00 so the run is reproducible. At night, streetlight complaints get an extra safety bonus (100% recall at 22:00).

## De-duplication agent
Each of 16 incidents is described by 3 differently-worded reports (often in different languages). There are 2 hard negatives per incident: the same category about 1 km away, and a different category at the same spot.
| Scenario | Precision | Recall | F1 |
|---|---|---|---|
| GPS-pinned reports (≤60 m jitter) | 100.0% | 96.9% | 98.4% |
| Text-only reports (locality from text) | 100.0% | 96.9% | 98.4% |

## Performance (full 7-agent pipeline, 150 live incidents in memory)
| Metric | Value |
|---|---|
| Latency p50 | 0.65 ms |
| Latency p95 | 0.93 ms |
| Latency p99 | 1.12 ms |
| Throughput (single thread) | 1,461 reports / second |
| Network calls / API cost | 0 / ₹0 (edge mode) |

Reproduce with `npm run bench`.
