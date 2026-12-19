// La guitare conserve ses trois types, la basse fournit une hauteur absolue.
export type Instrument = "guitar" | "bass";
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

export interface BassNote {
  readonly root: number;
  readonly quality: "note";
  readonly octave: number;
  readonly bass?: never;
}
export type Entry = Chord | BassNote;

export const NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const pc = (n: number) => ((n % 12) + 12) % 12;
export function fromMidi(midi: number): BassNote {
  return { root: pc(midi), quality: "note", octave: Math.floor(midi / 12) - 1 };
}
export const chordName = (c: Entry) =>
  c.quality === "note"
    ? NOTES[c.root] + c.octave
    : NOTES[c.root] + c.quality + (c.bass === undefined || c.bass === c.root ? "" : "/" + NOTES[c.bass]);

export function transpose(c: Entry, shift: number): Entry {
  if (c.quality === "note") return fromMidi((c.octave + 1) * 12 + c.root + shift);
  const moved = { root: pc(c.root + shift), quality: c.quality };
  return c.bass === undefined ? moved : { ...moved, bass: pc(c.bass + shift) };
}

const validPc = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 12;
export function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== "object") return false;
  const c = value as Entry;
  if (c.quality === "note")
    return validPc(c.root) && c.bass === undefined && Number.isInteger(c.octave) && c.octave >= 0 && c.octave <= 4;
  return validPc(c.root) && QUALITIES.includes(c.quality) && (c.bass === undefined || validPc(c.bass));
}

export function moveChord(chords: Entry[], from: number, to: number): Entry[] {
  if (from < 0 || from >= chords.length || to < 0 || to >= chords.length) return chords;
  const result = chords.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
