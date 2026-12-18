import { describe, expect, it } from "vitest";
import { StrumDetector, type StrumEvent } from "../src/dsp/strum";
import { analyzeStrum } from "../src/dsp/chroma";
import { chordName, type Chord } from "../src/theory/chords";
import { RATE, rng, strum } from "./guitar";

const G: Chord = { root: 7, quality: "" };
const D: Chord = { root: 2, quality: "" };
const Em: Chord = { root: 4, quality: "m" };
const C: Chord = { root: 0, quality: "" };

/** Concatène des accords (un toutes les `every` s), avec un bruit de fond faible, puis envoie par paquets de 1024. */
function run(chords: Chord[], every: number, opts: { noise?: number; gain?: number } = {}) {
  const n = Math.round((chords.length * every + 1.5) * RATE);
  const x = new Float32Array(n);
  const r = rng(9);
  for (let i = 0; i < n; i++) x[i] = (opts.noise ?? 0.0005) * (2 * r() - 1);
  chords.forEach((c, k) => {
    const s = strum(c, { seed: k + 1, dur: every });
    const at = Math.round((0.3 + k * every) * RATE);
    for (let i = 0; i < s.length && at + i < n; i++) x[at + i] += (opts.gain ?? 0.3) * s[i];
  });
  const d = new StrumDetector(RATE);
  const events: StrumEvent[] = [];
  for (let i = 0; i < n; i += 1024) events.push(...d.push(x.subarray(i, i + 1024)));
  return events;
}

const names = (events: StrumEvent[]) =>
  events
    .filter((e): e is Extract<StrumEvent, { type: "segment" }> => e.type === "segment")
    .map((e) => {
      const a = analyzeStrum(e.samples, RATE);
      return a.recognized ? chordName(a.candidates[0].chord) : "?";
    });

describe("détection des coups de médiator", () => {
  it("G D Em C, un accord toutes les 2 s : 4 attaques, 4 segments de 720 ms, 4 accords justes", () => {
    const ev = run([G, D, Em, C], 2);
    expect(ev.filter((e) => e.type === "onset").length).toBe(4);
    const segs = ev.filter((e) => e.type === "segment") as { samples: Float32Array }[];
    expect(segs.map((s) => Math.round((s.samples.length / RATE) * 1000))).toEqual([720, 720, 720, 720]);
    expect(names(ev)).toEqual(["G", "D", "Em", "C"]);
  });
  it("accords rapprochés (0,7 s) : chacun analysé sur ce qu'il a", () => {
    expect(names(run([G, D, Em, C], 0.7))).toEqual(["G", "D", "Em", "C"]);
  });
  it("se recale sur les cordes après un court bruit de main", () => {
    const signal = new Float32Array(RATE * 2);
    signal.fill(0.012, Math.round(0.1 * RATE), Math.round(0.12 * RATE));
    signal.set(strum(D, { spread: 0.04, dur: 1.2 }), Math.round(0.47 * RATE));
    const events = new StrumDetector(RATE).push(signal);
    expect(names(events)).toEqual(["D"]);
    expect(events.filter((e) => e.type === "onset")).toHaveLength(1);
    const segment = events.find((e) => e.type === "segment");
    expect(segment?.samples[0]).not.toBe(0);
  });
  it("bruit de fond seul : aucune attaque", () => {
    expect(run([], 1, { noise: 0.003 }).length).toBe(0);
  });
  it("jeu très faible, sous le seuil (−45 dBFS) : ignoré", () => {
    expect(run([G], 2, { gain: 0.002 }).length).toBe(0);
  });
});
