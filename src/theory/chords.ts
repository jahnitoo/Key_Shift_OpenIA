// Un seul dictionnaire pour le sélecteur manuel, le moteur et la validation du stockage.
// Les intervalles sont repliés sur une octave. Le suffixe, lui, reste intact.
export const INTERVALS = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  "7": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  "6": [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [0, 2, 4, 7],
  madd9: [0, 2, 3, 7],
  "7sus4": [0, 5, 7, 10],
  mMaj7: [0, 3, 7, 11],
  "9": [0, 2, 4, 7, 10],
  maj9: [0, 2, 4, 7, 11],
  m9: [0, 2, 3, 7, 10],
  "7b9": [0, 1, 4, 7, 10],
  "7#9": [0, 3, 4, 7, 10],
  "5": [0, 7],
  "11": [0, 2, 4, 5, 7, 10],
  m11: [0, 2, 3, 5, 7, 10],
  "13": [0, 2, 4, 5, 7, 9, 10],
  maj13: [0, 2, 4, 5, 7, 9, 11],
  m13: [0, 2, 3, 5, 7, 9, 10],
};
export type Quality = keyof typeof INTERVALS;
export const QUALITIES: Quality[] = [
  "",
  "m",
  "7",
  "maj7",
  "m7",
  "sus2",
  "sus4",
  "dim",
  "aug",
  "dim7",
  "m7b5",
  "6",
  "m6",
  "add9",
  "madd9",
  "7sus4",
  "mMaj7",
  "9",
  "maj9",
  "m9",
  "7b9",
  "7#9",
  "5",
  "11",
  "m11",
  "13",
  "maj13",
  "m13",
];

export interface Chord {
  readonly root: number;
  readonly quality: Quality;
  readonly bass?: number;
}

export const NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const pc = (n: number) => ((n % 12) + 12) % 12;
export const chordName = (c: Chord) =>
  NOTES[c.root] + c.quality + (c.bass === undefined || c.bass === c.root ? "" : "/" + NOTES[c.bass]);

export function transpose(c: Chord, shift: number): Chord {
  const moved = { root: pc(c.root + shift), quality: c.quality };
  return c.bass === undefined ? moved : { ...moved, bass: pc(c.bass + shift) };
}

const validPc = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 12;
export function isChord(value: unknown): value is Chord {
  if (!value || typeof value !== "object") return false;
  const c = value as Chord;
  return validPc(c.root) && QUALITIES.includes(c.quality) && (c.bass === undefined || validPc(c.bass));
}

export function moveChord(chords: Chord[], from: number, to: number): Chord[] {
  if (from < 0 || from >= chords.length || to < 0 || to >= chords.length) return chords;
  const result = chords.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
