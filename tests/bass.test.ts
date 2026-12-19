import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { BassDetector, type BassEvent } from "../src/dsp/bass";
import { chordName, fromMidi, isEntry, transpose } from "../src/theory/chords";
import { degreeName, estimateKey } from "../src/theory/degrees";
import { blank, deserialize, saveSession, updateSection } from "../src/lib/library";
import { sanitize } from "../src/lib/prefs";
import { readWav, rng } from "./guitar";

function synth(midi: number, rate: number, partials = [1, 0.6, 0.25], secs = 0.36) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  return Float32Array.from({ length: Math.round(secs * rate) }, (_, i) => {
    const phase = (i * 2 * Math.PI * hz) / rate;
    let v = 0;
    for (let n = 0; n < partials.length; n++) v += partials[n] * Math.sin(phase * (n + 1));
    return v * 0.2 * Math.min(1, i / (0.008 * rate)) * Math.exp((-1.3 * i) / rate);
  });
}

// Deux filtres passe-haut en série pour simuler l'atténuation du grave.
function highPass(signal: Float32Array, rate: number, cutoff: number) {
  const out = signal.slice();
  const a = rate / (rate + 2 * Math.PI * cutoff);
  for (let n = 0; n < 2; n++) {
    let last = 0,
      y = 0;
    for (let i = 0; i < out.length; i++) {
      y = a * (y + out[i] - last);
      last = out[i];
      out[i] = y;
    }
  }
  return out;
}
const names = (events: BassEvent[]) => events.flatMap((e) => (e.type === "pitch" && e.note ? [chordName(e.note)] : []));
function first(signal: Float32Array, rate: number, chunk = 1024) {
  const d = new BassDetector(rate);
  for (let i = 0; i < signal.length; i += chunk) {
    const hits = names(d.push(signal.subarray(i, i + chunk)));
    if (hits.length) return hits[0];
  }
}

describe("Basse monophonique", () => {
  it.each(["E1", "G1", "A1", "Bb1", "B1", "D2", "E2"])(
    "reconnaît la prise %s avec et sans filtrage des graves",
    (name) => {
      const audio = readWav(path.join(__dirname, "fixtures/bass", name + ".wav"));
      expect(first(audio, 32000)).toBe(name);
      expect(first(highPass(audio, 32000, 180), 32000, 733)).toBe(name);
    },
  );
  it.each([44100, 48000])(
    "suit le manche de A0 à G4 à %i Hz, y compris B0 et le drop D",
    (rate) => {
      for (let midi = 21; midi <= 67; midi++) {
        const expected = chordName(fromMidi(midi));
        expect(first(synth(midi, rate), rate), expected).toBe(expected);
        expect(first(synth(midi + 0.22, rate, [0, 1, 0.42, 0.3]), rate), expected + " sans fondamentale").toBe(
          expected,
        );
      }
    },
    20000,
  );
  it("garde l’octave quand un harmonique domine et que la corde est un peu basse", () => {
    for (const midi of [23, 26, 28, 33, 38, 43, 48, 53, 60, 67]) {
      const audio = synth(midi - 0.27, 48000, [0.08, 0.24, 1, 0.31]);
      const noise = rng(midi);
      expect(
        first(
          audio.map((v) => v + 0.03 * (noise() - 0.5)),
          48000,
          128,
        ),
      ).toBe(chordName(fromMidi(midi)));
    }
  });
  it("rejette silence, bruit, impulsions, attaques trop courtes et signal sous le seuil", () => {
    const noise = rng(5);
    const d = new BassDetector(44100);
    expect(names(d.push(new Float32Array(22050)))).toEqual([]);
    expect(names(d.push(Float32Array.from({ length: 44100 }, () => noise() - 0.5)))).toEqual([]);
    expect(names(d.push(synth(28, 44100, [1], 0.11)))).toEqual([]);
    expect(names(d.push(Float32Array.of(1, ...new Float32Array(8000))))).toEqual([]);
    expect(names(d.push(synth(28, 44100).map((v) => v * 0.002)))).toEqual([]);
    expect(first(synth(81, 44100, [1]), 44100)).toBeUndefined();
  });
  it("évite un doublon après validation et suit la note suivante sans couper le micro", () => {
    const d = new BassDetector(48000);
    const held = synth(28, 48000, [1, 0.55], 1.2);
    expect(names(d.push(held.subarray(0, 15360)))).toEqual(["E1"]);
    d.reset();
    expect(names(d.push(held.subarray(15360)))).toEqual([]);
    expect(names(d.push(synth(33, 48000)))).toEqual(["A1"]);
    d.reset();
    d.push(new Float32Array(8000));
    expect(names(d.push(synth(33, 48000)))).toEqual(["A1"]);
  });
});

describe("Lignes de basse", () => {
  it("transpose aussi l’octave, y compris à la frontière Si/Do", () => {
    expect(chordName(transpose(fromMidi(23), 1))).toBe("C1");
    expect(chordName(transpose(fromMidi(36), -1))).toBe("B1");
    for (let midi = 21; midi <= 67; midi++)
      for (let shift = -12; shift <= 12; shift++) {
        const note = fromMidi(midi);
        expect(transpose(note, shift)).toEqual(fromMidi(midi + shift));
        expect(transpose(transpose(note, shift), -shift)).toEqual(note);
      }
  });
  it("distingue une note isolée d’un accord majeur dans les degrés et les sauvegardes", () => {
    const line = [28, 31, 33, 40].map(fromMidi);
    const key = estimateKey(line)!;
    expect(key).toEqual({ tonic: 4, mode: "open" });
    expect(line.map((n) => degreeName(n, key))).toEqual(["I", "♭III", "IV", "I"]);
    const draft = updateSection(blank(), { chords: [...line, { root: 4, quality: "m" }] });
    const library = saveSession({ draft, saved: [] }, "Ligne");
    expect(deserialize(JSON.parse(JSON.stringify(library)))).toEqual(library);
    expect(isEntry({ root: 4, quality: "note" })).toBe(false);
    expect(isEntry({ root: 4, quality: "note", octave: 1.5 })).toBe(false);
    expect(sanitize({ instrument: "bass" }).instrument).toBe("bass");
    expect(sanitize({}).instrument).toBe("guitar");
  });
});

// Série Karoryfer distincte des sept extraits de régression. WAV PCM mono 24 bits à 44,1 kHz.
const folder = process.env.KEYSHIFT_BASS;
it.skipIf(!folder)(
  "83 notes entières de deux basses, brutes et filtrées",
  () => {
    for (const [model, last] of [
      ["babyblue", 63],
      ["darkblack", 64],
    ] as const) {
      for (let midi = 23; midi <= last; midi++) {
        const id = model + "-" + midi;
        const b = readFileSync(path.join(folder!, id + ".wav"));
        const offset = b.indexOf("data") + 8;
        expect(b.readUInt16LE(34)).toBe(24);
        expect(b.readUInt32LE(24)).toBe(44100);
        const signal = Float32Array.from({ length: 44100 }, (_, i) => b.readIntLE(offset + 3 * i, 3) / 8388608);
        const expected = chordName(fromMidi(midi));
        expect(first(signal, 44100), id).toBe(expected);
        expect(first(highPass(signal, 44100, 180), 44100), id + " filtré").toBe(expected);
      }
    }
  },
  30000,
);
