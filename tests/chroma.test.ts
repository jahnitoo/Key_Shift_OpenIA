import { describe, expect, it } from "vitest";
import { analyzeStrum } from "../src/dsp/chroma";
import { KEEP_S, SKIP_S } from "../src/dsp/strum";
import { chordName, transpose, type Chord } from "../src/theory/chords";
import { RATE, note, rng, strum, type StrumOpts } from "./guitar";

// Doigtés indépendants du dictionnaire de l'analyseur, du grave vers l'aigu.
const extended: Record<string, number[]> = {
  C7: [48, 52, 58, 60, 64],
  G7: [43, 47, 50, 55, 59, 65],
  D7: [50, 57, 60, 66],
  E7: [40, 47, 50, 56, 59, 64],
  A7: [45, 52, 55, 61, 64],
  Cmaj7: [48, 52, 55, 59, 64],
  Am7: [45, 52, 55, 60, 64],
  Em7: [40, 47, 50, 55, 59, 64],
  Dm7: [50, 57, 60, 65],
  Bm7: [47, 54, 57, 62, 66],
  Dsus2: [50, 57, 62, 64],
  Dsus4: [50, 57, 62, 67],
  Asus2: [45, 52, 57, 59, 64],
  Asus4: [45, 52, 57, 62, 64],
  Cdim: [48, 54, 60, 63],
  Cdim7: [48, 54, 57, 63],
  Cadd9: [48, 52, 55, 62, 67],
  C9: [48, 52, 58, 62, 67],
  Bm7b5: [47, 53, 57, 62],
  "C/E": [40, 48, 52, 55, 60, 64],
  "C/G": [43, 48, 52, 55, 60, 64],
  "D/F#": [42, 50, 57, 62, 66],
  "Am/C": [48, 52, 57, 60, 64],
  "G/B": [47, 50, 55, 59, 67],
};
const examples = new Map<string, number[] | Chord>();
for (let i = 0; i < 24; i++) {
  const c: Chord = { root: i >> 1, quality: i % 2 ? "m" : "" };
  examples.set(chordName(c), c);
}
for (const [name, notes] of Object.entries(extended)) examples.set(name, notes);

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
        const got = chordName(transpose(a.candidates[0].chord, -(options.semitones ?? 0)));
        if (!a.recognized || got !== name) errors.push(name + " → " + got + " (" + a.confidence + ")");
      }
      expect(errors).toEqual([]);
    },
    15000,
  );
  it("affiche les deux lectures de Am7 = C6/A, avec une confiance réduite", () => {
    const a = analyzeStrum(segment(strum(extended.Am7)), RATE);
    expect(a.candidates.slice(0, 2).map((c) => chordName(c.chord))).toEqual(["Am7", "C6/A"]);
    expect(a.confidence).toBeLessThan(85);
    expect(a.confidence).toBeGreaterThan(0);
  });
  it("rejette les 33 cordes isolées avec leurs harmoniques", () => {
    for (let m = 40; m <= 72; m++) expect(analyzeStrum(segment(note(m)), RATE).recognized, String(m)).toBe(false);
  });
  it("rejette silence, impulsion courte, bruit, quinte isolée", () => {
    const r = rng(4);
    const noise = Float32Array.from({ length: RATE }, () => r() - 0.5);
    for (const x of [new Float32Array(RATE), noise, noise.slice(0, 700), segment(strum([40, 47, 52]))]) {
      expect(analyzeStrum(x, RATE).confidence).toBe(0);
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
    top3 = 0,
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
        if (a.candidates.some((c) => chordName(c.chord) === name)) top3++;
      }
    }
  }
  console.log({ total, correct, top3, rejected });
  expect(correct / total).toBeGreaterThan(0.9);
  expect(top3 / total).toBeGreaterThan(0.97);
}, 20000);
