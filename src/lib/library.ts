import { isChord, type Chord } from "../theory/chords";

// Tous les dépôts Pages de jahnitoo partagent la même origine, y compris Key-Shift.
export const STORAGE_KEY = "keyshift-openia.library.v1";
export const LIMIT = 12;

export interface Draft {
  id: string | null;
  name: string;
  chords: Chord[];
  shift: number;
}
export interface Progression extends Draft {
  id: string;
}
export interface Library {
  draft: Draft;
  saved: Progression[];
}

export const blank = (): Draft => ({ id: null, name: "", chords: [], shift: 0 });
export const clampShift = (n: number) => (Number.isFinite(n) ? Math.min(LIMIT, Math.max(-LIMIT, Math.round(n))) : 0);

function readDraft(raw: unknown): Draft | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Draft;
  // Ne jamais raccourcir silencieusement une progression endommagée.
  if (!Array.isArray(d.chords) || !d.chords.every(isChord)) return null;
  return {
    id: typeof d.id === "string" && d.id ? d.id : null,
    name: typeof d.name === "string" ? d.name.slice(0, 60) : "",
    chords: d.chords,
    shift: clampShift(d.shift),
  };
}

export function deserialize(raw: unknown): Library {
  const data = raw as Partial<Library> | null;
  const saved: Progression[] = [];
  if (Array.isArray(data?.saved)) {
    for (const value of data.saved) {
      const row = readDraft(value);
      if (row?.id && row.chords.length && !saved.some((p) => p.id === row.id)) {
        saved.push({ ...row, id: row.id, name: row.name.trim() || "Sans titre" });
      }
    }
  }
  const draft = readDraft(data?.draft) || blank();
  if (!saved.some((p) => p.id === draft.id)) draft.id = null;
  return { draft, saved };
}

export function loadLibrary(): Library {
  try {
    return deserialize(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return deserialize(null);
  }
}

export function saveLibrary(library: Library): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    return true;
  } catch {
    return false;
  }
}

// Enregistrer copie les accords de référence, jamais le résultat affiché.
export function saveProgression(library: Library, name: string, copy = false): Library {
  const { draft, saved } = library;
  if (!draft.chords.length || !name.trim()) return library;
  const id = (!copy && draft.id) || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const entry: Progression = { id, name: name.trim().slice(0, 60), chords: draft.chords.slice(), shift: draft.shift };
  return { draft: { ...entry }, saved: [entry, ...saved.filter((p) => p.id !== id)] };
}

export function hasEdits({ draft, saved }: Library): boolean {
  const original = saved.find((s) => s.id === draft.id);
  if (!original) return draft.chords.length > 0;
  return JSON.stringify(original.chords) !== JSON.stringify(draft.chords) || original.shift !== draft.shift;
}
