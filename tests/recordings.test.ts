// Exécution facultative après scripts/fetch-evaluation.py, sans réseau durant les tests.
import path from "node:path";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeStrum } from "../src/dsp/chroma";
import { StrumDetector, KEEP_S, SKIP_S } from "../src/dsp/strum";
import { NOTES, pc, chordName } from "../src/theory/chords";
import { readWav, RATE } from "./guitar";

const folder = process.env.KEYSHIFT_AUDIO;
const sharps = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function firstProposal(wav: Float32Array) {
  // Comme le worker, on fige la première proposition, même si la prise
  // contient plusieurs attaques. Aucun choix selon le résultat attendu.
  const detector = new StrumDetector(44100);
  for (const e of detector.push(wav)) {
    if (e.type !== "segment") continue;
    const a = analyzeStrum(e.samples, detector.sampleRate, detector.gateDb);
    if (a.recognized) return chordName(a.candidates[0].chord);
  }
  return "?";
}

describe.skipIf(!folder)("enregistrements externes", () => {
  for (const [split, subdir, count, minimum, minimumD] of [
    ["Test", "fender", 6, 133, 6],
    ["Train", "reserve", 6, 129, 5],
    ["Train", "validation", 10, 210, 8],
  ] as const) {
    it(
      "accords entiers sur Fender acoustique · " + subdir,
      () => {
        const errors: string[] = [];
        let exactD = 0,
          rejected = 0,
          correct = 0;
        // Les numéros de prise ne sont pas consécutifs pour toutes les notes.
        const files = readdirSync(path.join(folder!, subdir));
        for (const [root, note] of sharps.entries())
          for (const quality of ["", "m"]) {
            const takes = files.filter((f) => f.startsWith(split + "_" + note + quality + "_") && f.endsWith(".wav"));
            expect(takes).toHaveLength(count);
            for (const filename of takes) {
              const expected = NOTES[root] + quality;
              const got = firstProposal(readWav(path.join(folder!, subdir, filename)));
              if (expected === "Dm") expect(got, filename).toBe("Dm");
              if (expected === "D") {
                expect(["D", "D5"], filename).toContain(got);
                if (got === "D") exactD++;
              }
              if (got === expected) correct++;
              else errors.push(filename + " → " + got);
              if (got === "?") rejected++;
            }
          }
        console.log({ subdir, correct, rejected, errors });
        expect(correct).toBeGreaterThanOrEqual(minimum);
        expect(exactD).toBeGreaterThanOrEqual(minimumD);
      },
      120000,
    );
  }

  it("96 quintes assemblées avec EGFxSet et 36 cordes isolées", () => {
    function name(wave: Float32Array) {
      const samples = wave.subarray(Math.round(RATE * SKIP_S), Math.round(RATE * (SKIP_S + KEEP_S)));
      const a = analyzeStrum(samples, RATE);
      return a.recognized ? chordName(a.candidates[0].chord) : "?";
    }
    const errors: string[] = [];
    for (const tone of ["Clean", "RAT", "TubeScreamer"])
      for (let fret = 0; fret < 12; fret++) {
        const expected = NOTES[pc(40 + fret)] + "5";
        const [bass, fifth, octave] = [6, 5, 4].map((s) =>
          readWav(path.join(folder!, "egt", tone + "_" + s + "_" + (s === 6 ? fret : fret + 2) + ".wav")),
        );
        expect(name(bass), tone + " " + fret).toBe("?");
        for (const doubled of [false, true]) {
          const wave = bass.map((v, i) =>
            doubled ? 0.3 * (v + (fifth[i - 300] || 0) + (octave[i - 600] || 0)) : 0.45 * (v + (fifth[i - 300] || 0)),
          );
          const variants = tone === "Clean" ? [wave, wave.map((v) => Math.tanh(8 * v))] : [wave];
          variants.forEach((v, i) => {
            const got = name(v);
            if (got !== expected) errors.push([tone, expected, doubled, i, got].join(" "));
          });
        }
      }
    expect(errors).toEqual([]);
  }, 30000);
});
