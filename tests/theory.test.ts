import { describe, expect, it } from "vitest";
import { QUALITIES, chordName, transpose, moveChord, type Chord } from "../src/theory/chords";
import { blank, deserialize, hasEdits, saveProgression, type Library } from "../src/lib/library";

const chords: Chord[] = [
  { root: 0, quality: "" },
  { root: 9, quality: "m" },
  { root: 5, quality: "" },
  { root: 7, quality: "" },
];
const original = (): Library => ({ draft: { ...blank(), chords, shift: -2 }, saved: [] });

describe("transposition", () => {
  it("descend d'un ton sans modifier la référence", () => {
    expect(chords.map((c) => chordName(transpose(c, -2)))).toEqual(["Bb", "Gm", "Eb", "F"]);
    expect(chords.map(chordName)).toEqual(["C", "Am", "F", "G"]);
  });
  it("déplace aussi la basse", () => {
    expect(chordName(transpose({ root: 2, quality: "maj7", bass: 6 }, -2))).toBe("Cmaj7/E");
    expect(chordName(transpose({ root: 10, quality: "m7b5", bass: 0 }, 2))).toBe("Cm7b5/D");
  });
  it("conserve chaque couleur et intervalle de basse à chacun des 25 crans", () => {
    for (const quality of QUALITIES)
      for (let root = 0; root < 12; root++) {
        const c = Object.freeze({ root, quality, bass: (root + 4) % 12 });
        for (let shift = -12; shift <= 12; shift++) {
          const moved = transpose(c, shift);
          expect(moved.quality).toBe(quality);
          expect(moved.bass).toBe((moved.root + 4) % 12);
          expect(transpose(moved, -shift)).toEqual(c);
        }
      }
  });
  it("déplace les doublons par position", () => {
    expect(moveChord([...chords, chords[0]], 4, 1).map(chordName)).toEqual(["C", "C", "Am", "F", "G"]);
    expect(moveChord(chords, 0, -1)).toBe(chords);
  });
});

describe("bibliothèque locale", () => {
  it("isole le brouillon, une copie et la version sauvegardée", () => {
    const lib = saveProgression(original(), "Refrain");
    expect(hasEdits(lib)).toBe(false);
    const edited = { ...lib, draft: { ...lib.draft, chords: moveChord(chords, 0, 1), shift: 5 } };
    expect(hasEdits(edited)).toBe(true);
    const copy = saveProgression(edited, "Autre", true);
    expect(copy.saved[1].chords.map(chordName)).toEqual(["C", "Am", "F", "G"]);
    expect(copy.saved[1].shift).toBe(-2);
    expect(copy.saved[0].chords.map(chordName)).toEqual(["Am", "C", "F", "G"]);
    expect(deserialize(JSON.parse(JSON.stringify(copy)))).toEqual(copy);
    expect(saveProgression(edited, "Nouveau nom").saved).toHaveLength(1);
  });
  it("ouvre les anciennes progressions sans retirer les extensions ni la basse", () => {
    const draft = {
      ...blank(),
      chords: [
        { root: 2, quality: "maj9", bass: 9 },
        { root: 0, quality: "m7" },
        { root: 2, quality: "5" },
      ],
    };
    expect(deserialize({ draft }).draft.chords.map(chordName)).toEqual(["Dmaj9/A", "Cm7", "D5"]);
  });
  it("borne le décalage et ignore les entrées invalides", () => {
    const raw = { id: "x", name: "Test", chords, shift: -20 };
    const lib = deserialize({
      draft: { ...raw, shift: Infinity },
      saved: [null, raw, raw, { ...raw, id: "y", chords: [{ root: 5, quality: "oops" }] }],
    });
    expect(lib.draft.shift).toBe(0);
    expect(lib.saved).toEqual([{ ...raw, shift: -12 }]);
    expect(deserialize({ draft: { chords: [null] } }).draft).toEqual(blank());
  });
});
