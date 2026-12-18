// Détection polyphonique de guitare. On cherche la paire fondamentale/quinte,
// puis une tierce persistante indépendante des harmoniques de ces deux notes.
import { pc, CAPTURE_QUALITIES, type CaptureQuality } from "../theory/chords";
import { DEFAULT_GATE_DB } from "./strum";
import { framePeaks, frameSize, estimateTuning, type Peak } from "./spectrum";

export interface Candidate {
  chord: { root: number; quality: CaptureQuality };
}
export interface StrumAnalysis {
  candidates: Candidate[];
  recognized: boolean;
  confidence: number;
  chroma: number[];
  frames: number;
  tuningCents: number;
}
// Niveau minimal après filtrage des partiels et compression des amplitudes.
const MIN_TONE = 0.13;
const zeros = () => new Array<number>(12).fill(0);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function profile(peaks: Peak[], tuning: number) {
  const max = peaks.reduce((m, p) => Math.max(m, p.a), 0);
  // Résolution par octave avant de réunir les hauteurs de même nom.
  const bins = new Float64Array(110);
  const freqs = new Float64Array(110);
  const partial = (f: number) =>
    peaks.reduce((m, p) => (Math.abs(p.f / f - 1) < 0.015 ? Math.max(m, p.a / max) : m), 0);
  let total = 0,
    tonal = 0;
  for (const { a, f } of peaks) {
    if (a < 0.035 * max) continue;
    const midi = 69 + 12 * Math.log2(f / 440) - tuning / 100;
    const k = Math.round(midi);
    const delta = Math.abs(midi - k);
    const power = a * a;
    total += power;
    tonal += power * Math.cos(2 * Math.PI * delta);
    const near = clamp((0.5 - delta) / 0.28);
    if ((a / max) * near > bins[k]) {
      bins[k] = (a / max) * near;
      freqs[k] = f;
    }
  }
  // Une attaque de médiator ou de la parole répartit les pics hors de la grille.
  if (!total || tonal / total < 0.28) return null;
  const levels = zeros();
  const evidence = (k: number) => bins[k + 12] + bins[k + 19] + bins[k + 24];

  for (let k = 37; k <= 78; k++) {
    const amp = bins[k];
    if (amp < 0.04) continue;
    const support = clamp(evidence(k) / 0.22);
    let value = Math.sqrt(amp) * (0.7 + 0.3 * support);
    if (k < 48) value *= 0.6 + 0.4 * support;
    // Les partiels 3, 5 et 7 simulent une quinte, une tierce ou un autre
    // degré. Un pic plus haut peut être une corde distincte si elle a
    // elle-même des partiels que le grave n'explique pas.
    for (const offset of [19, 28, 31, 34]) {
      const low = k - offset;
      if (low < 39 || (low < 40 && bins[low] < 0.15)) continue;
      const octaves = bins[low + 12] + bins[low + 24];
      // Si le micro coupe le grave, ne pas inventer un cinquième partiel
      // sur la seule foi de l’octave. La tierce tempérée est à 2,520 fois
      // cette octave, le partiel à 2,500 fois.
      if (
        offset === 28 &&
        !bins[low] &&
        bins[low + 12] > 0.1 &&
        (freqs[k] / freqs[low + 12] > 2.51 || (amp > 0.4 && evidence(k) > 0.25))
      )
        continue;
      const origin =
        offset === 28 || offset === 34
          ? clamp((bins[low] + octaves * 0.1) / 0.08) * clamp((bins[low] + octaves) / 0.2)
          : clamp((bins[low] - 0.08) / 0.17) * (0.3 + 0.7 * clamp(octaves / 0.15));
      value *= 1 - 0.9 * origin;
    }
    // Une saturation d’une fondamentale avec sa quinte produit entre
    // autres 2,5 f, tout près d’une tierce majeure. Chercher aussi 3,5 f
    // et 5,5 f ainsi que les partiels indépendants de la tierce.
    if (k >= 53 && bins[k - 16] > 0.09 && bins[k - 9] > 0.06) {
      const fundamental = freqs[k - 16];
      const difference = partial(fundamental * 3.5) + partial(fundamental * 5.5);
      const ratio = freqs[k] / fundamental;
      const distinct =
        amp > difference * 1.95 || (amp > 0.12 && ratio > 2.507 && (bins[k + 19] > 0.13 || bins[k + 12] > 0.16));
      if (difference > 0.034 && !distinct) value *= 0.14;
    }
    const pitch = pc(k);
    levels[pitch] = Math.max(levels[pitch], value);
  }
  // Test d’une corde isolée même si son troisième partiel domine.
  const single = peaks.some((base) => {
    if (base.a < max * 0.03 || base.f > 650) return false;
    // Exception pour une fréquence de différence faible produite par une
    // quinte saturée. Ses multiples 2 et 3 sont les deux cordes jouées.
    if (base.a < max * 0.13 && partial(5 * base.f) < 0.28 && partial(2 * base.f) > 0.35 && partial(3 * base.f) > 0.23)
      return false;
    let residual = 0;
    for (const p of peaks) {
      const h = Math.round(p.f / base.f);
      if (h === 0 || Math.abs(p.f / (base.f * h) - 1) > 0.021) residual += p.a * p.a;
    }
    const hasFifth = partial(1.5 * base.f) > 0.15;
    return residual < total * (hasFifth ? 0.018 : 0.045);
  });
  return { levels, single };
}

export function classify(frames: Peak[][]): StrumAnalysis {
  const tuningCents = estimateTuning(frames);
  const features = frames.map((peaks) => profile(peaks, tuningCents)).filter((r) => r !== null);
  const rows = features.map((p) => p.levels);
  const chroma = zeros();
  const n = rows.length;
  const reject = (): StrumAnalysis => ({
    recognized: false,
    confidence: 0,
    chroma,
    frames: n,
    candidates: [],
    tuningCents,
  });
  if (features.filter((a) => !a.single).length < Math.max(2, n * 0.45)) return reject();
  // La médiane étouffe les bruits brefs, la moyenne conserve une corde
  // attaquée plus tard (en particulier la chanterelle sur Ré ouvert).
  for (let i = 0; i < 12; i++) {
    const vals = rows.map((r) => r[i]).sort((a, b) => a - b);
    const mean = vals.reduce((s, v) => s + v, 0) / n;
    chroma[i] = 0.6 * mean + 0.4 * vals[Math.floor(n * 0.5)];
  }
  const norm = Math.hypot(...chroma) || 1;
  const ending = rows.slice(-2);
  const ranking = chroma
    .map((r, root) => {
      const fifth = pc(root + 7),
        minor = pc(root + 3),
        major = pc(root + 4);
      const f = chroma[fifth];
      const third = chroma[major] >= chroma[minor] ? major : minor;
      // Une corde aiguë peut entrer après les autres. Accepter une tierce
      // claire sur les deux dernières trames si la même quinte sonne encore.
      const late = ending.every((v) => v[third] > 0.3 && v[root] > MIN_TONE && v[fifth] > MIN_TONE);
      const t = late ? Math.max(chroma[third], 0.5 * Math.min(...ending.map((v) => v[third]))) : chroma[third];
      const present = rows.filter((v) => v[third] > MIN_TONE).length / n;
      const triad = t > MIN_TONE && (present >= 1 / 3 || late);
      const quality: CaptureQuality = triad ? (third === major ? "" : "m") : "5";
      // La fondamentale et la quinte pèsent plus que la tierce. Leur
      // présence simultanée évite de réunir deux notes successives.
      const strength = (r + f + 0.65 * t + 0.3 * Math.min(r, f)) / norm;
      const score = strength + (triad ? 0.06 : 0);
      const fit = Math.hypot(r, f, triad ? chroma[third] : 0) / norm;
      const support =
        rows.filter((v) => v[root] > MIN_TONE && (v[fifth] > MIN_TONE || (triad && v[third] > MIN_TONE))).length / n;
      return { root, quality, score, fit, support, t, f, r, present, other: Math.min(chroma[major], chroma[minor]) };
    })
    .sort((a, b) => b.score - a.score);
  const best = ranking[0];
  const { root, quality, fit, support, t, f, r } = best;
  // Sur une attaque courte ou très déséquilibrée, un bruit de caisse
  // peut dominer une corde. Exiger une meilleure couverture du spectre.
  const minimumFit = r < 0.3 ? 0.95 : n < 4 ? 0.91 : 0.78;
  if (fit <= minimumFit || support < 0.4 || r <= 0.16 || (f <= 0.16 && (t <= 0.22 || quality === "5"))) return reject();

  // Indice de stabilité, non probabiliste. Diminuer le score près du
  // seuil de la tierce ou lorsque les deux tierces se concurrencent.
  const margin = clamp((best.score - ranking[1].score) / 0.45);
  const clarity =
    quality === "5" ? clamp(1 - t / MIN_TONE) : clamp((t - Math.max(MIN_TONE, best.other)) / 0.22) * best.present;
  const confidence = Math.round(
    95 * (0.35 * fit + 0.35 * support + 0.3 * margin) * (0.68 + 0.32 * clarity) * (0.8 + 0.2 * clamp(n / 4)),
  );
  // Les deux autres types sont des raccourcis de correction manuelle.
  const candidates = [quality, ...CAPTURE_QUALITIES.filter((q) => q !== quality)].map((q) => ({
    chord: { root, quality: q },
  }));
  return { recognized: true, confidence, chroma, frames: n, candidates, tuningCents };
}
export function analyzeStrum(x: Float32Array, sampleRate: number, gateDb = DEFAULT_GATE_DB): StrumAnalysis {
  const frames = framePeaks(x, sampleRate);
  // Un frottement peut franchir le seuil RMS puis ne laisser que du bruit
  // de fond. Exiger un pic soutenu à moins de 4 dB sous le seuil d’écoute.
  // Une sinusoïde de niveau RMS 1 donne un pic de N / √8 après Hann.
  const floor = (frameSize(sampleRate) / Math.sqrt(8)) * 10 ** ((gateDb - 4) / 20);
  const audible = frames.filter((row) => row.some((p) => p.a >= floor));
  return classify(audible.length >= Math.max(2, frames.length / 3) ? frames : []);
}
