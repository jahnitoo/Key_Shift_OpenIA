// Plusieurs cordes simultanées : on explique d'abord les partiels dans le spectre
// (avec leur octave), puis seulement on replie les fondamentales sur 12 classes.
import { INTERVALS, pc, QUALITIES, type Chord } from "../theory/chords";
import { framePeaks, estimateTuning, type Peak } from "./spectrum";

export interface Candidate {
  chord: Chord;
  score: number;
}
export interface StrumAnalysis {
  candidates: Candidate[];
  recognized: boolean;
  confidence: number;
  bass: number | null;
  chroma: number[];
  frames: number;
  tuningCents: number;
}

// Une quinte seule ne donne pas la tierce. Les 11e et 13e sont le plus souvent
// incomplètes à la guitare. On les garde disponibles dans le sélecteur.
const models = QUALITIES.filter((q) => [3, 4, 5].includes(INTERVALS[q].length))
  .flatMap((quality) =>
    Array.from({ length: 12 }, (_, root) => ({
      quality,
      root,
      tones: INTERVALS[quality].map((i) => pc(i + root)),
      omitFifth: false,
    })),
  )
  .flatMap((model) => {
    // Doigtés compacts de septième/neuvième : tierce et septième restent
    // indispensables, mais la quinte juste est souvent omise (C7 x32310).
    if (!["7", "maj7", "m7", "mMaj7", "9", "maj9", "m9", "7b9", "7#9"].includes(model.quality)) return [model];
    const tones = model.tones.filter((n) => n !== pc(model.root + 7));
    return [model, { ...model, tones, omitFifth: true }];
  });

const zeros = () => new Array<number>(12).fill(0);

function fundamentals(peaks: Peak[], tuning: number) {
  const max = peaks.reduce((m, p) => Math.max(m, p.a), 0);
  const detected: Peak[] = [];
  const levels = zeros();
  let bass: number | null = null;
  // Les pics arrivent dans l'ordre des fréquences. Une corde plus grave
  // peut déjà expliquer une partie d'un pic, mais pas forcément la totalité.
  for (const p of peaks) {
    if (p.f > 550 || p.a < max * 0.055) continue;
    const midi = 69 + 12 * Math.log2(p.f / 440) - tuning / 100;
    if (Math.abs(midi - Math.round(midi)) > 0.38) continue;
    let residual = p.a / max;
    for (const lower of detected) {
      const h = Math.round(p.f / lower.f);
      if (h < 2 || h > 10) continue;
      const cents = 1200 * Math.log2(p.f / (h * lower.f));
      if (Math.abs(cents) < 32) residual -= lower.a * (3.6 / h);
    }
    if (residual < 0.055) continue;
    detected.push({ f: p.f, a: residual });
    const note = pc(Math.round(midi));
    if (bass === null && residual >= 0.15 && p.f <= 400) bass = note;
    // Un troisième partiel net renforce une corde étouffée. Exiger un pic
    // à la fondamentale évite de créer une note à partir du partiel seul.
    const third = peaks.find((h) => Math.abs(h.f / p.f - 3) < 0.035);
    const support = third ? Math.min(residual, third.a / max) * 0.4 : 0;
    levels[note] = Math.max(levels[note], residual + support);
  }
  return { levels, bass };
}

/** Similarité avec le modèle et pénalité pour une note absente (une extension
 * doit être entendue). La basse départage sans imposer la fondamentale. */
function rank(levels: number[], bass: number | null) {
  const norm = Math.hypot(...levels) || 1;
  return models
    .map(({ root, quality, tones, omitFifth }) => {
      let sum = 0;
      let missing = 0;
      for (const note of tones) {
        sum += levels[note];
        missing += Math.max(0, 1 - levels[note] / 0.42);
      }
      const match = sum / (Math.sqrt(tones.length) * norm);
      const inBass = bass !== null && tones.includes(bass);
      const score = match - 0.1 * missing - (omitFifth ? 0.055 : 0) + (root === bass ? 0.036 : inBass ? 0 : -0.035);
      const chord: Chord = inBass && bass !== root ? { root, quality, bass } : { root, quality };
      return { chord, score, tones };
    })
    .sort((a, b) => b.score - a.score);
}

export function analyzeStrum(x: Float32Array, sampleRate: number): StrumAnalysis {
  const frames = framePeaks(x, sampleRate);
  const tuningCents = estimateTuning(frames);
  const evidence = frames.map((peaks) => fundamentals(peaks, tuningCents));
  const bassVotes = zeros();
  const chroma = zeros();
  for (const { levels, bass } of evidence) {
    if (bass !== null) bassVotes[bass]++;
    // Chaque trame vote une fois, même si l'attaque était beaucoup plus forte.
    levels.forEach((v, i) => {
      chroma[i] += Math.min(1, v * 4.5) / frames.length;
    });
  }
  const votes = Math.max(...bassVotes);
  const bass = votes > frames.length * 0.5 ? bassVotes.indexOf(votes) : null;
  const ranked = rank(chroma, bass);
  const candidates: Candidate[] = [];
  for (const { chord, score } of ranked) {
    if (candidates.some((c) => c.chord.root === chord.root && c.chord.quality === chord.quality)) continue;
    candidates.push({ chord, score });
    if (candidates.length === 3) break;
  }
  const best = candidates[0];
  const margin = best.score - candidates[1].score;
  const notes = ranked[0].tones;
  const stable = evidence.filter(({ levels }) => notes.every((i) => levels[i] > 0.065)).length / (frames.length || 1);
  const recognized = frames.length >= 3 && best.score >= 0.84 && stable >= 0.4 && notes.every((i) => chroma[i] >= 0.22);
  // Indice de confiance, pas une probabilité statistique. L'écart entre les
  // deux premières lectures est déterminant pour les accords ambigus.
  const confidence = recognized
    ? Math.round(100 * (0.38 * Math.min(1, best.score) + 0.27 * stable + 0.35 * Math.min(1, margin / 0.13)))
    : 0;
  return { recognized, confidence, bass, candidates, chroma, frames: frames.length, tuningCents };
}
