// Multinomial Naive Bayes over word, bigram and character n-gram features.
// Tiny, fast, fully on-device, and supports online learning from officer corrections.
import { features } from './text.js';

export class NaiveBayes {
  constructor({ alpha = 0.3, scale = 14 } = {}) {
    this.alpha = alpha;
    this.scale = scale; // softmax sharpness after per-feature averaging (calibration)
    this.classes = new Map(); // c -> { docs, total, counts: Map }
    this.vocab = new Set();
    this.docs = 0;
  }

  learn(text, label, weight = 1) {
    let k = this.classes.get(label);
    if (!k) { k = { docs: 0, total: 0, counts: new Map() }; this.classes.set(label, k); }
    k.docs += weight;
    this.docs += weight;
    for (const f of features(text)) {
      k.counts.set(f, (k.counts.get(f) || 0) + weight);
      k.total += weight;
      this.vocab.add(f);
    }
  }

  train(examples) {
    for (const ex of examples) this.learn(ex.t, ex.c);
    return this;
  }

  // Returns [{ label, p }] sorted by probability.
  predict(text) {
    const feats = features(text).filter((f) => this.vocab.has(f));
    const V = this.vocab.size;
    const raw = [];
    for (const [label, k] of this.classes) {
      const denom = Math.log(k.total + this.alpha * V);
      let s = 0;
      for (const f of feats) s += Math.log((k.counts.get(f) || 0) + this.alpha) - denom;
      const prior = Math.log(k.docs / this.docs);
      raw.push({ label, s: feats.length ? s / feats.length : 0, prior });
    }
    if (!feats.length) return raw.map((r) => ({ label: r.label, p: 1 / raw.length }));
    const max = Math.max(...raw.map((r) => r.s));
    const exps = raw.map((r) => ({ label: r.label, e: Math.exp((r.s - max) * this.scale + r.prior * 0.1) }));
    const Z = exps.reduce((a, b) => a + b.e, 0);
    return exps.map((x) => ({ label: x.label, p: x.e / Z })).sort((a, b) => b.p - a.p);
  }

  stats() {
    return { classes: this.classes.size, features: this.vocab.size, docs: this.docs };
  }
}
