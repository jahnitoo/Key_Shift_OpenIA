import { describe, expect, it } from "vitest";
import { analyzeStrum } from "../src/dsp/chroma";
import { KEEP_S, SKIP_S } from "../src/dsp/strum";
import { chordName, pc, transpose, type Chord } from "../src/theory/chords";
import { RATE, note, rng, strum, type StrumOpts } from "./guitar";

// Deux formes de triades et trois positions de quinte par fondamentale.
// La quinte peut tenir sur deux cordes ou doubler la fondamentale à l’octave.
const examples: [string, number[] | Chord][] = [];
for (let root = 0; root < 12; root++) {
  for (const quality of ["", "m"] as const) {
    const chord = { root, quality };
    examples.push([chordName(chord), chord]);
  }
  const bass = 40 + pc(root - 4);
  const name = chordName({ root, quality: "5" });
  examples.push(
    [name, [bass, bass + 7]],
    [name, [bass, bass + 7, bass + 12]],
    [chordName({ root: pc(root + 5), quality: "5" }), [bass + 5, bass + 12, bass + 17]],
  );
}

function segment(samples: Float32Array, rate = RATE) {
  const from = Math.round(SKIP_S * RATE);
  return Float32Array.from({ length: Math.round(KEEP_S * rate) }, (_, i) => {
    const pos = from + (i * RATE) / rate;
    const k = Math.floor(pos);
    return samples[k] + (pos - k) * (samples[k + 1] - samples[k]);
  });
}

const conditions: [string, StrumOpts, number][] = [
  ["standard", {}, RATE],
  ["−30 cents", { cents: -30, seed: 2 }, RATE],
  ["+30 cents", { cents: 30, seed: 3 }, RATE],
  ["un demi-ton plus bas", { semitones: -1, seed: 4 }, RATE],
  ["bruit à −30 dB", { noiseDb: 30, seed: 5 }, RATE],
  ["40 ms par corde", { spread: 0.04, seed: 6 }, RATE],
  ["44,1 kHz", { seed: 19 }, 44100],
  ["48 kHz", { seed: 11 }, 48000],
];

describe("accords grattés assemblés à partir de notes de guitare CC0", () => {
  it.each(conditions)(
    "%s",
    (_, options, rate) => {
      const errors: string[] = [];
      for (const [name, chord] of examples) {
        const a = analyzeStrum(segment(strum(chord, options), rate), rate);
        const got = a.recognized ? chordName(transpose(a.candidates[0].chord, -(options.semitones ?? 0))) : "?";
        if (!a.recognized || got !== name) errors.push(name + " → " + got + " (" + a.confidence + ")");
      }
      expect(errors).toEqual([]);
    },
    15000,
  );
  it("distingue D, Dm et D5 malgré une résonance proche du Si grave", () => {
    for (const [name, notes] of [
      ["D", [50, 57, 62, 66]],
      ["Dm", [50, 57, 62, 65]],
      ["D5", [50, 57, 62]],
    ] as const) {
      const samples = strum([...notes]).map((v, i) => v + 0.08 * Math.sin((2 * Math.PI * 124 * i) / RATE));
      const a = analyzeStrum(segment(samples), RATE);
      expect(a.recognized, name).toBe(true);
      const choices = a.candidates.map((c) => chordName(c.chord));
      expect(choices[0]).toBe(name);
      expect(choices.sort()).toEqual(["D", "D5", "Dm"]);
    }
  });
  it("attend la tierce de Ré quand la chanterelle arrive à la fin du geste", () => {
    const slow = strum([50, 57, 62, 66], { spread: 0.18 });
    const result = analyzeStrum(segment(slow), RATE);
    expect(result.recognized && chordName(result.candidates[0].chord)).toBe("D");
  });
  it("préserve la tierce de Mi quand le grave a été filtré", () => {
    const high = strum([52, 59, 64, 68]);
    const result = analyzeStrum(segment(high), RATE);
    expect(result.recognized && chordName(result.candidates[0].chord)).toBe("E");
  });
  it("respecte le seuil réglé pour les prises très faibles", () => {
    const weak = segment(strum([50, 57, 62, 66])).map((v) => v * 0.01);
    expect(analyzeStrum(weak, RATE, -30).recognized).toBe(false);
    expect(analyzeStrum(weak, RATE, -65).recognized).toBe(true);
  });
  it("préserve le type après saturation de l’accord complet", () => {
    for (const [name, chord] of examples) {
      const wet = strum(chord, { seed: 91 }).map((v) => Math.tanh(6 * v));
      const a = analyzeStrum(segment(wet), RATE);
      expect(a.recognized && chordName(a.candidates[0].chord), name).toBe(name);
    }
  }, 15000);
  it("rejette les 33 cordes isolées avec leurs harmoniques", () => {
    for (let m = 40; m <= 72; m++) expect(analyzeStrum(segment(note(m)), RATE).recognized, String(m)).toBe(false);
  });
  it("rejette silence, impulsion courte, bruit", () => {
    const r = rng(4);
    const noise = Float32Array.from({ length: RATE }, () => r() - 0.5);
    for (const x of [new Float32Array(RATE), noise, noise.slice(0, 700)]) {
      expect(analyzeStrum(x, RATE)).toMatchObject({ confidence: 0, recognized: false, candidates: [] });
    }
  });
  it("lit une triade sans échantillons, avec des partiels et des amplitudes inégales", () => {
    const y = Float32Array.from(
      { length: 48000 },
      (_, i) =>
        [110, 130.81, 164.81].reduce(
          (s, f, k) =>
            s +
            [1, 0.7, 0.5, 0.25, 0.22, 0.1].reduce(
              (a, v, h) => a + (1 - 0.18 * k) * v * Math.sin((2 * Math.PI * f * (h + 1) * i) / 48000),
              0,
            ),
          0,
        ) * 0.1,
    );
    const a = analyzeStrum(y, 48000);
    expect(a.recognized).toBe(true);
    expect(chordName(a.candidates[0].chord)).toBe("Am");
  });
});

// Mesure de robustesse distincte des cas de référence. Plusieurs phénomènes
// combinés sur le même accord, avec des tirages reproductibles.
it("résiste à des écarts de niveau entre cordes, du bruit et deux réflexions simulées", () => {
  let total = 0,
    correct = 0,
    rightRoot = 0,
    rejected = 0;
  const random = rng(731);
  for (let pass = 0; pass < 3; pass++) {
    for (const [name, chord] of examples) {
      const dry = strum(chord, {
        seed: ++total + 700,
        spread: 0.008 + random() * 0.03,
        cents: 40 * random() - 20,
      });
      const y = dry.map(
        (v, i) => 0.17 * (v + 0.26 * (dry[i - 507] || 0) - 0.17 * (dry[i - 1378] || 0) + 0.07 * (2 * random() - 1)),
      );
      const a = analyzeStrum(segment(y), RATE);
      if (!a.recognized) rejected++;
      else {
        if (chordName(a.candidates[0].chord) === name) correct++;
        if (a.candidates.some((c) => chordName(c.chord) === name)) rightRoot++;
      }
    }
  }
  console.log({ total, correct, rightRoot, rejected });
  expect(correct / total).toBeGreaterThan(0.9);
  expect(rightRoot / total).toBeGreaterThan(0.97);
}, 20000);
