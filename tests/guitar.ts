// Outils de test : lecture des vraies notes de guitare (tests/fixtures/notes, CC0) et fabrication d'accords grattés.
import { readFileSync } from "node:fs";
import path from "node:path";
import { voicing, voicingMidi } from "./voicings";
import type { Chord } from "../src/theory/chords";

export const RATE = 22050;

/** WAV PCM 16 bits, mono ou stéréo ramenée en mono pour les prises externes. */
export function readWav(file: string): Float32Array {
  const b = readFileSync(file);
  let channels = 0;
  let o = 12;
  while (o < b.length - 8) {
    const id = b.toString("ascii", o, o + 4);
    const size = b.readUInt32LE(o + 4);
    if (id === "fmt ") {
      channels = b.readUInt16LE(o + 10);
      if ((channels !== 1 && channels !== 2) || b.readUInt16LE(o + 22) !== 16)
        throw new Error("Format WAV incompatible " + file);
    }
    if (id === "data" && channels) {
      const n = size / (2 * channels);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const pos = o + 8 + i * channels * 2;
        const left = b.readInt16LE(pos);
        out[i] = channels === 1 ? left / 32768 : (left + b.readInt16LE(pos + 2)) / 65536;
      }
      return out;
    }
    o += 8 + size + (size & 1);
  }
  throw new Error(`Pas de données dans ${file}`);
}

const cache = new Map<number, Float32Array>();
export function note(midi: number): Float32Array {
  let s = cache.get(midi);
  if (!s) {
    s = readWav(path.join(__dirname, "fixtures/notes", `m${midi}.wav`));
    cache.set(midi, s);
  }
  return s;
}

/** Générateur pseudo-aléatoire à graine (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StrumOpts {
  /** Désaccord global en cents (rééchantillonnage). */
  cents?: number;
  /** Décalage en demi-tons du son réel (−1 = guitare accordée un demi-ton plus bas). */
  semitones?: number;
  /** Écart entre deux cordes, en s (coup de médiator vers le bas). */
  spread?: number;
  /** Bruit blanc, en dB sous la crête. */
  noiseDb?: number;
  seed?: number;
  dur?: number;
}

/** Accord gratté avec le doigté de l'app, joué note par note avec les vraies notes enregistrées. */
export function strum(c: Chord | number[], o: StrumOpts = {}): Float32Array {
  const r = rng(o.seed ?? 1);
  const ratio = 2 ** (((o.cents ?? 0) + 100 * (o.semitones ?? 0)) / 1200);
  const dur = o.dur ?? 1.6;
  const out = new Float32Array(Math.round(dur * RATE));
  (Array.isArray(c) ? c : voicingMidi(voicing(c))).forEach((m, k) => {
    const s = note(m);
    const at = Math.round(k * (o.spread ?? 0.012) * RATE);
    const g = 0.6 + 0.4 * r();
    for (let i = at; i < out.length; i++) {
      const pos = (i - at) * ratio;
      const j = Math.floor(pos);
      if (j + 1 >= s.length) break;
      out[i] += g * (s[j] + (s[j + 1] - s[j]) * (pos - j));
    }
  });
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] /= peak || 1;
  if (o.noiseDb !== undefined) {
    const amp = 10 ** (-o.noiseDb / 20);
    for (let i = 0; i < out.length; i++) out[i] += amp * (2 * r() - 1);
  }
  return out;
}
