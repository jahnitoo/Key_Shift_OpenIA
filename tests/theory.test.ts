import { describe, expect, it } from "vitest";
import { QUALITIES, chordName, transpose, moveChord, type Chord } from "../src/theory/chords";
import {
  addSection,
  removeSection,
  updateSection,
  blank,
  deserialize,
  hasEdits,
  saveSession,
  type Library,
} from "../src/lib/library";

const chords: Chord[] = [
  { root: 0, quality: "" },
  { root: 9, quality: "m" },
  { root: 5, quality: "" },
  { root: 7, quality: "" },
];
const original = (): Library => ({
  draft: { ...blank(), sections: [{ name: "Couplet", chords }], shift: -2 },
  saved: [],
});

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
    const lib = saveSession(original(), "Refrain");
    expect(hasEdits(lib)).toBe(false);
    const edited = { ...lib, draft: { ...updateSection(lib.draft, { chords: moveChord(chords, 0, 1) }), shift: 5 } };
    expect(hasEdits(edited)).toBe(true);
    const copy = saveSession(edited, "Autre", true);
    expect(copy.saved[1].sections[0].chords.map(chordName)).toEqual(["C", "Am", "F", "G"]);
    expect(copy.saved[1].shift).toBe(-2);
    expect(copy.saved[0].sections[0].chords.map(chordName)).toEqual(["Am", "C", "F", "G"]);
    expect(deserialize(JSON.parse(JSON.stringify(copy)))).toEqual(copy);
    expect(saveSession(edited, "Nouveau nom").saved).toHaveLength(1);
  });
  it("ouvre les anciennes progressions sans retirer les extensions ni la basse", () => {
    const draft = {
      name: "Archive",
      chords: [
        { root: 2, quality: "maj9", bass: 9 },
        { root: 0, quality: "m7" },
        { root: 2, quality: "5" },
      ],
    };
    expect(deserialize({ draft }).draft.sections[0].chords.map(chordName)).toEqual(["Dmaj9/A", "Cm7", "D5"]);
  });
  it("réunit, renomme puis vide une seule section sans toucher à la sauvegarde", () => {
    const draft = addSection(original().draft, "Refrain", chords);
    expect(draft.sections[1].chords).not.toBe(chords);
    const lib = saveSession({ draft, saved: [] }, "Morceau");
    expect(hasEdits({ ...lib, draft: { ...lib.draft, active: 0 } })).toBe(false);
    const changed = updateSection(lib.draft, { name: "Pont", chords: [] });
    expect(changed.sections[1]).toEqual({ name: "Pont", chords: [] });
    expect(changed.sections[0].chords).toEqual(chords);
    expect(lib.saved[0].sections[1]).toEqual({ name: "Refrain", chords });
    expect(hasEdits({ ...lib, draft: changed })).toBe(true);
    const left = removeSection(changed);
    expect(left.active).toBe(0);
    expect(removeSection(left)).toEqual(left);
  });
  it("restaure la section active et garde les sections vides", () => {
    const draft = addSection(original().draft, "Pont");
    const saved = saveSession({ draft, saved: [] }, "Essai");
    expect(deserialize(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(deserialize({ draft: { ...draft, active: 55 } }).draft.active).toBe(0);
  });
  it("borne le décalage et ignore les entrées invalides", () => {
    const raw = { id: "x", name: "Test", chords, shift: -20 };
    const lib = deserialize({
      draft: { ...raw, shift: Infinity },
      saved: [null, raw, raw, { ...raw, id: "y", chords: [{ root: 5, quality: "oops" }] }],
    });
    expect(lib.draft.shift).toBe(0);
    expect(lib.saved).toEqual([{ id: "x", name: "Test", active: 0, sections: [{ name: "Test", chords }], shift: -12 }]);
    expect(deserialize({ draft: { chords: [null] } }).draft).toEqual(blank());
  });
});
