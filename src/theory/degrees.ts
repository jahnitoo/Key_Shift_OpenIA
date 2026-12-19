import { NOTES, pc, type Entry } from "./chords";

export interface Key {
  tonic: number;
  mode: "major" | "minor";
}
// Une ligne de basse ou des quintes seules peuvent suggérer un centre sans en préciser le mode.
export type Tonality = Key | { tonic: number; mode: "open" };

export function isKey(value: unknown): value is Key {
  if (!value || typeof value !== "object") return false;
  const { tonic, mode } = value as Key;
  return Number.isInteger(tonic) && tonic >= 0 && tonic < 12 && (mode === "major" || mode === "minor");
}

export const keys: Key[] = NOTES.flatMap((_, tonic) => [
  { tonic, mode: "major" as const },
  { tonic, mode: "minor" as const },
]);

const scales = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};
const triads = {
  major: ["major", "minor", "minor", "major", "major", "minor", "dim"],
  minor: ["minor", "dim", "major", "minor", "minor", "major", "major"],
};

function family(q: Entry["quality"]) {
  if (q === "note") return "note";
  if (q === "5" || q.includes("sus")) return "open";
  if (q.startsWith("dim") || q === "m7b5") return "dim";
  if (q.startsWith("m") && !q.startsWith("maj")) return "minor";
  return "major";
}

// Comparer les accords entiers aux deux gammes, à partir de la progression
// originale. L’ordre intervient pour distinguer deux tonalités relatives.
function fit(chords: Entry[], { tonic, mode }: Key) {
  let score = 0;
  for (let i = 0; i < chords.length; i++) {
    const { root, quality } = chords[i];
    const distance = pc(root - tonic);
    const degree = scales[mode].indexOf(distance);
    const kind = family(quality);
    const expected = triads[mode][degree];
    const dominant = mode === "minor" && distance === 7 && kind === "major";
    if (kind === "note") score += degree >= 0 ? 2 : -1;
    else if (kind === expected || dominant) score += 3;
    else if (kind === "open" && expected && expected !== "dim") score += 2;
    else if (mode === "major" && distance === 10 && kind !== "minor")
      score += 0.5; // ♭VII rock
    else score -= 1.5;

    if (distance === 7) score += 0.35;
    if (distance !== 0 || (kind !== "open" && kind !== "note" && kind !== expected)) continue;
    score += 0.8;
    if (i === 0) score += 2.5;
    if (i === chords.length - 1) score += 1.2;
    const previous = chords[i - 1];
    if (chords.length >= 3 && previous && pc(previous.root - tonic) === 7) {
      // Une résolution V–I pèse plus que la première note dans un ii–V–I.
      if (family(previous.quality) === "major") score += 2.4;
    }
  }
  return score;
}

export function estimateKey(chords: Entry[]): Tonality | null {
  if (chords.length < 2) return null;
  let best = keys[0];
  let highest = -Infinity;
  // En cas d’égalité, conserver la même lecture après transposition.
  for (let offset = 0; offset < 12; offset++) {
    const tonic = pc(chords[0].root + offset);
    for (const mode of ["major", "minor"] as const) {
      const key = { tonic, mode };
      const score = fit(chords, key);
      if (score > highest) {
        highest = score;
        best = key;
      }
    }
  }
  return chords.every((c) => c.quality === "note" || family(c.quality) === "open")
    ? { tonic: best.tonic, mode: "open" }
    : best;
}

const roman = {
  major: ["I", "♭II", "II", "♭III", "III", "IV", "♭V", "V", "♭VI", "VI", "♭VII", "VII"],
  minor: ["I", "♭II", "II", "III", "♯III", "IV", "♭V", "V", "VI", "♯VI", "VII", "♯VII"],
};

export function degreeName(c: Entry, key: Tonality): string {
  const scale = key.mode === "minor" ? "minor" : "major";
  const degree = roman[scale][pc(c.root - key.tonic)];
  const kind = family(c.quality);
  if (c.quality === "note") return degree;
  if (c.quality === "5") return degree + "⁵";
  if (c.quality === "m7b5") return degree.toLowerCase() + "ø7";
  if (kind === "dim") return degree.toLowerCase() + (c.quality === "dim7" ? "°7" : "°");
  if (kind === "minor") return degree.toLowerCase() + c.quality.slice(1);
  return degree + (c.quality === "aug" ? "+" : c.quality);
}

export function keyName(key: Tonality, shift = 0): string {
  const note = NOTES[pc(key.tonic + shift)];
  if (key.mode === "open") return "Centre " + note;
  return note + (key.mode === "minor" ? " mineur" : " majeur");
}
