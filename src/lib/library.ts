import { isKey, type Key } from "../theory/degrees";
import { isChord, type Chord } from "../theory/chords";

export const STORAGE_KEY = "keyshift-openia.library.v2";
const PREVIOUS_KEY = "keyshift-openia.library.v1";
export const LIMIT = 12;

export interface Section {
  name: string;
  chords: Chord[];
  tonality?: Key;
}
export interface Draft {
  id: string | null;
  name: string;
  sections: Section[];
  active: number;
  shift: number;
}
export interface Session extends Draft {
  id: string;
}
export interface Library {
  draft: Draft;
  saved: Session[];
}

export const blank = (): Draft => ({
  id: null,
  name: "",
  sections: [{ name: "Couplet", chords: [] }],
  active: 0,
  shift: 0,
});
export const clampShift = (n: number) => (Number.isFinite(n) ? Math.min(LIMIT, Math.max(-LIMIT, Math.round(n))) : 0);

function readDraft(raw: unknown): Draft | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Draft & { chords?: unknown };
  const name = typeof d.name === "string" ? d.name.trim().slice(0, 60) : "";
  // Une progression enregistrée avant la v0.3 devient une session à une section.
  const source = d.sections ?? [{ name: name || "Couplet", chords: d.chords }];
  if (!Array.isArray(source) || source.length === 0) return null;
  const sections: Section[] = [];
  for (const s of source) {
    if (!s || !Array.isArray(s.chords) || !s.chords.every(isChord)) return null;
    const label = typeof s.name === "string" ? s.name.trim().slice(0, 60) : "";
    const section: Section = { name: label || "Section " + (sections.length + 1), chords: s.chords };
    if (isKey(s.tonality)) section.tonality = s.tonality;
    sections.push(section);
  }
  return {
    id: typeof d.id === "string" && d.id ? d.id : null,
    name,
    sections,
    active: Number.isInteger(d.active) && d.active >= 0 && d.active < sections.length ? d.active : 0,
    shift: clampShift(d.shift),
  };
}

export function deserialize(raw: unknown): Library {
  const data = raw as Partial<Library> | null;
  const saved: Session[] = [];
  if (Array.isArray(data?.saved)) {
    for (const value of data.saved) {
      const row = readDraft(value);
      if (row?.id && !saved.some((p) => p.id === row.id)) {
        saved.push({ ...row, id: row.id, name: row.name || "Sans titre" });
      }
    }
  }
  const draft = readDraft(data?.draft) || blank();
  if (!saved.some((p) => p.id === draft.id)) draft.id = null;
  return { draft, saved };
}

export function loadLibrary(): Library {
  try {
    return deserialize(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(PREVIOUS_KEY) ?? "null"));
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

export function updateSection(draft: Draft, patch: Partial<Section>, index = draft.active): Draft {
  return { ...draft, sections: draft.sections.map((s, i) => (i === index ? { ...s, ...patch } : s)) };
}
export function addSection(draft: Draft, name: string, chords: Chord[] = []): Draft {
  if (!name.trim()) return draft;
  return {
    ...draft,
    active: draft.sections.length,
    sections: [...draft.sections, { name: name.trim().slice(0, 60), chords: chords.slice() }],
  };
}
export function removeSection(draft: Draft): Draft {
  if (draft.sections.length === 1) return draft;
  const sections = draft.sections.filter((_, i) => i !== draft.active);
  return { ...draft, sections, active: Math.min(draft.active, sections.length - 1) };
}
export function snapshot(draft: Draft): Draft {
  return { ...draft, sections: draft.sections.map((s) => ({ ...s, chords: s.chords.slice() })) };
}

export function saveSession(library: Library, name: string, copy = false): Library {
  const { draft, saved } = library;
  if (!name.trim()) return library;
  const id = (!copy && draft.id) || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const entry: Session = { ...snapshot(draft), id, name: name.trim().slice(0, 60) };
  return { draft: snapshot(entry), saved: [entry, ...saved.filter((p) => p.id !== id)] };
}

export function hasEdits({ draft, saved }: Library): boolean {
  const original = saved.find((s) => s.id === draft.id) ?? blank();
  return JSON.stringify(original.sections) !== JSON.stringify(draft.sections) || original.shift !== draft.shift;
}
