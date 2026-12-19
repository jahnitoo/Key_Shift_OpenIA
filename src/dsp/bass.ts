// Détection monophonique pour basse. La corrélation normalisée suit le
// motif complet de la corde, même si le micro atténue la fondamentale.
import { fromMidi, type BassNote } from "../theory/chords";
import { DEFAULT_GATE_DB } from "./strum";

const HOP = 0.04;
const FRAME_HOPS = 4;
const MIN_HZ = 26; // La grave (A0) avec marge d’accordage.
const STABLE = 3;

interface Pitch {
  midi: number;
  clarity: number;
}

// Fonction de différence normalisée de McLeod. Interpoler les sommets
// avant de comparer une période avec ses multiples (erreurs d’octave).
function pitch(x: Float32Array, rate: number): Pitch | null {
  let mean = 0;
  for (const v of x) mean += v;
  mean /= x.length;
  // Chercher aussi les périodes plus courtes que la tessiture, sinon
  // une note trop aiguë peut être rabattue à l’octave inférieure.
  const minLag = 2;
  const maxLag = Math.ceil(rate / MIN_HZ);
  const nsdf = new Float64Array(maxLag + 2);
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let sum = 0,
      energy = 0;
    for (let i = lag; i < x.length; i++) {
      const a = x[i] - mean,
        b = x[i - lag] - mean;
      sum += a * b;
      energy += a * a + b * b;
    }
    nsdf[lag] = (2 * sum) / (energy + 1e-12);
  }
  let best = 0;
  const peaks: Pitch[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    const a = nsdf[lag - 1],
      b = nsdf[lag],
      c = nsdf[lag + 1];
    if (b < 0.65 || a > b || b <= c) continue;
    const delta = (0.5 * (a - c)) / (a - 2 * b + c);
    const clarity = b - 0.25 * (a - c) * delta;
    const midi = 69 + 12 * Math.log2(rate / (lag + delta) / 440);
    peaks.push({ midi, clarity });
    best = Math.max(best, clarity);
  }
  if (best < 0.78) return null;
  const peak = peaks.find((p) => p.clarity >= best * 0.98);
  return peak && peak.midi >= 20.5 && peak.midi < 67.5 ? peak : null;
}

export type BassEvent = { type: "onset" } | { type: "pitch"; note: BassNote | null; confidence: number };

export class BassDetector {
  levelDb = -120;
  private readonly stride: number;
  private readonly hop: number;
  private readonly window: Float32Array;
  private filled = 0;
  private sum = 0;
  private energy = 0;
  private count = 0;
  private frames = 0;
  private held: number | null = null;
  private recent: Pitch[] = [];
  private pending = false;

  constructor(
    readonly sampleRate: number,
    public gateDb = DEFAULT_GATE_DB,
  ) {
    // Moyenne par groupes de points. Conserver au moins 10 kHz pour résoudre les harmoniques aiguës.
    this.stride = Math.max(1, Math.floor(sampleRate / 10000));
    this.hop = Math.round((sampleRate * HOP) / this.stride);
    this.window = new Float32Array(this.hop * FRAME_HOPS);
  }

  reset() {
    // Ne pas reprendre la même corde qui résonne après « Valider ».
    this.frames = 0;
    this.recent = [];
    this.pending = false;
    this.filled = this.count = this.sum = this.energy = 0;
  }

  push(samples: Float32Array): BassEvent[] {
    const events: BassEvent[] = [];
    for (const v of samples) {
      this.sum += v;
      this.energy += v * v;
      if (++this.count < this.stride) continue;
      this.window[this.window.length - this.hop + this.filled++] = this.sum / this.stride;
      this.count = this.sum = 0;
      if (this.filled !== this.hop) continue;
      const db = 10 * Math.log10(this.energy / (this.hop * this.stride) + 1e-12);
      this.energy = this.filled = 0;
      this.step(db, events);
      this.levelDb = db;
      this.window.copyWithin(0, this.hop);
    }
    return events;
  }

  private step(db: number, events: BassEvent[]) {
    if (db < this.gateDb || db > this.levelDb + 8) {
      if (this.pending && db < this.gateDb) events.push({ type: "pitch", note: null, confidence: 0 });
      this.frames = 0;
      this.pending = false;
      this.held = null;
      this.recent = [];
    }
    if (db < this.gateDb) return;
    if (++this.frames === 1 && this.held === null) {
      this.pending = true;
      events.push({ type: "onset" });
    }
    if (this.frames < FRAME_HOPS) return;
    const p = pitch(this.window, this.sampleRate / this.stride);
    if (!p || this.recent.some((v) => Math.abs(v.midi - p.midi) > 0.42)) this.recent = [];
    if (p) this.recent.push(p);
    if (this.recent.length >= STABLE) {
      const midi = Math.round(this.recent.reduce((s, v) => s + v.midi, 0) / STABLE);
      if (midi !== this.held) {
        const confidence = Math.round(100 * Math.min(0.99, ...this.recent.map((v) => v.clarity)));
        events.push({ type: "pitch", note: fromMidi(midi), confidence });
        this.held = midi;
        this.pending = false;
      }
      this.recent.shift();
    }
    if (this.pending && this.frames >= 10) {
      this.pending = false;
      events.push({ type: "pitch", note: null, confidence: 0 });
    }
  }
}
