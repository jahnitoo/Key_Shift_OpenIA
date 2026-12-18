// Les nouvelles entrées sont toujours des majeurs, des mineurs ou des quintes.
export const CAPTURE_QUALITIES = ["", "m", "5"] as const;
export type CaptureQuality = (typeof CAPTURE_QUALITIES)[number];

// Les anciennes progressions restent lisibles et transposables à l’identique.
export const QUALITIES = [
  ...CAPTURE_QUALITIES,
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
  "11",
  "m11",
  "13",
  "maj13",
  "m13",
] as const;
export type Quality = (typeof QUALITIES)[number];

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
