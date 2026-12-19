// Préférences dans localStorage, clé versionnée. Lecture dans un try/catch, fusion avec les défauts,
// bornage de chaque valeur lue. Changer une valeur par défaut = migration explicite (defaultsVersion).

import type { Instrument } from "../theory/chords";
import { DEFAULT_GATE_DB } from "../dsp/strum";

export const PREFS_KEY = "keyshift-openia.prefs.v1";

export interface Prefs {
  instrument: Instrument;
  /** Accordage de l’instrument : 0 = standard (La 440), −1 = un demi-ton plus bas (Eb). Les noms suivent la forme jouée. */
  tuning: 0 | -1;
  bassTuning: 0 | -1;
  /** Seuil d'écoute du micro (dBFS) : en dessous, un coup de médiator est ignoré (bruit de la pièce). */
  gateDb: number;
  keepAwake: boolean;
  deviceId: string;
  defaultsVersion: number;
}

export const DEFAULTS: Prefs = {
  instrument: "guitar",
  tuning: 0,
  bassTuning: 0,
  gateDb: DEFAULT_GATE_DB,
  keepAwake: true,
  deviceId: "",
  defaultsVersion: 1,
};

export const tuningFor = (prefs: Prefs, instrument = prefs.instrument) =>
  instrument === "bass" ? prefs.bassTuning : prefs.tuning;

export const GATE_MIN = -65;
export const GATE_MAX = -25;

export function sanitize(raw: unknown): Prefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const gate = typeof r.gateDb === "number" && Number.isFinite(r.gateDb) ? Math.round(r.gateDb) : DEFAULTS.gateDb;
  return {
    instrument: r.instrument === "bass" ? "bass" : "guitar",
    tuning: r.tuning === -1 ? -1 : 0,
    bassTuning: r.bassTuning === -1 ? -1 : 0,
    gateDb: Math.max(GATE_MIN, Math.min(GATE_MAX, gate)),
    keepAwake: typeof r.keepAwake === "boolean" ? r.keepAwake : DEFAULTS.keepAwake,
    deviceId: typeof r.deviceId === "string" ? r.deviceId : "",
    defaultsVersion: DEFAULTS.defaultsVersion,
  };
}

export function loadPrefs(): Prefs {
  try {
    return sanitize(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null"));
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* stockage plein ou interdit : tant pis, on garde la session */
  }
}
