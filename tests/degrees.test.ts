import { describe, expect, it } from "vitest";
import { blank, deserialize, hasEdits, saveSession, updateSection } from "../src/lib/library";
import { NOTES, transpose, type Chord, type Quality } from "../src/theory/chords";
import { degreeName, estimateKey, keyName, type Key } from "../src/theory/degrees";

function progression(names: string): Chord[] {
  return names.split(" ").map((name) => {
    const [, note, quality] = /^([A-G][b#]?)(.*)$/.exec(name)!;
    return { root: NOTES.indexOf(note), quality: quality as Quality };
  });
}
const cMajor: Key = { tonic: 0, mode: "major" };
const aMinor: Key = { tonic: 9, mode: "minor" };

describe("Lecture harmonique", () => {
  it("attend au moins deux accords", () => {
    expect(estimateKey([])).toBeNull();
    expect(estimateKey(progression("D"))).toBeNull();
  });
  it.each([
    ["C Am F G C G5", "C majeur", "I vi IV V I V⁵"],
    ["C G Am F", "C majeur", "I V vi IV"],
    ["D A Bm G", "D majeur", "I V vi IV"],
    ["C F", "C majeur", "I IV"],
    ["Dm G C", "C majeur", "ii V I"],
    ["Am F C G", "A mineur", "i VI III VII"],
    ["Am Dm E Am", "A mineur", "i iv V i"],
    ["E5 C5 G5 D5", "Centre E", "I⁵ ♭VI⁵ ♭III⁵ ♭VII⁵"],
    ["A5 D5 E5 D5", "Centre A", "I⁵ IV⁵ V⁵ IV⁵"],
    ["C A5 F G", "C majeur", "I VI⁵ IV V"],
    ["Dm7 G7 Cmaj7", "C majeur", "ii7 V7 Imaj7"],
  ])("analyse %s", (source, name, expected) => {
    const chords = progression(source);
    const key = estimateKey(chords)!;
    expect(keyName(key)).toBe(name);
    for (let shift = -12; shift <= 12; shift++) {
      const moved = chords.map((c) => transpose(c, shift));
      const movedKey = estimateKey(moved)!;
      expect(keyName(movedKey)).toBe(keyName(key, shift));
      expect(moved.map((c) => degreeName(c, movedKey)).join(" ")).toBe(expected);
    }
  });
  it("accepte une autre lecture et conserve les degrés altérés et les accords anciens", () => {
    expect(progression("C Am F G").map((c) => degreeName(c, aMinor))).toEqual(["III", "i", "VI", "VII"]);
    expect(progression("Bb Eb Ab Bdim Dm7b5").map((c) => degreeName(c, cMajor))).toEqual([
      "♭VII",
      "♭III",
      "♭VI",
      "vii°",
      "iiø7",
    ]);
    expect(degreeName({ root: 0, quality: "", bass: 4 }, cMajor)).toBe("I");
  });
  it("conserve la correction avec la session et ignore une tonalité corrompue", () => {
    const chords = progression("C Am F G");
    const draft = updateSection(blank(), { chords, tonality: aMinor });
    const saved = saveSession({ draft, saved: [] }, "Essai");
    const restored = deserialize(JSON.parse(JSON.stringify(saved)));
    expect(restored.saved[0].sections[0].tonality).toEqual(aMinor);
    expect(hasEdits(restored)).toBe(false);
    expect(hasEdits({ ...restored, draft: updateSection(restored.draft, { tonality: undefined }) })).toBe(true);
    for (const tonality of [
      null,
      { tonic: 12, mode: "major" },
      { tonic: 3, mode: "open" },
      { tonic: 2.5, mode: "minor" },
    ]) {
      const result = deserialize({ draft: { sections: [{ name: "Pont", chords, tonality }] } });
      expect(result.draft.sections).toEqual([{ name: "Pont", chords }]);
    }
  });
});
