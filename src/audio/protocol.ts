import type { Entry, Instrument } from "../theory/chords";

// Le même contrat de validation sert pour les accords et les notes isolées.
export interface Recognition {
  candidates: { chord: Entry }[];
  confidence: number;
  recognized: boolean;
}

interface Take {
  instrument: Instrument;
  revision: number;
}
export type ToWorker =
  | ({ type: "live"; port: MessagePort; sampleRate: number; gateDb: number } & Take)
  | { type: "gate"; gateDb: number }
  | ({ type: "reset" } & Take);

export type FromWorker =
  | { type: "level"; db: number }
  | { type: "onset"; revision: number }
  | { type: "result"; analysis: Recognition; revision: number };
