// Le flux reste dans le worker, même quand on change d’instrument en cours d’écoute.
import { BassDetector } from "../dsp/bass";
import { analyzeStrum } from "../dsp/chroma";
import { StrumDetector } from "../dsp/strum";
import type { Instrument } from "../theory/chords";
import type { FromWorker, ToWorker, Recognition } from "./protocol";

let detector: StrumDetector | BassDetector;
let lastLevel = 0;
let locked = false;
let revision = 0;
const post = (m: FromWorker) => (self as unknown as Worker).postMessage(m);

function create(instrument: Instrument, rate: number, gate: number) {
  return instrument === "bass" ? new BassDetector(rate, gate) : new StrumDetector(rate, gate);
}

function result(analysis: Recognition) {
  locked = analysis.recognized;
  post({ type: "result", analysis, revision });
}

function receive(p: MessageEvent<Float32Array>) {
  // Continuer à suivre le niveau et la fin d’une note pendant la validation.
  for (const ev of detector.push(p.data)) {
    if (locked) continue;
    if (ev.type === "onset") post({ type: "onset", revision });
    else if (ev.type === "pitch")
      result({
        recognized: !!ev.note,
        candidates: ev.note ? [{ chord: ev.note }] : [],
        confidence: ev.confidence,
      });
    else result(analyzeStrum(ev.samples, detector.sampleRate, detector.gateDb));
  }
  const now = performance.now();
  if (now - lastLevel > 50) {
    lastLevel = now;
    post({ type: "level", db: detector.levelDb });
  }
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "live") {
    detector = create(m.instrument, m.sampleRate, m.gateDb);
    revision = m.revision;
    m.port.onmessage = receive;
  } else if (m.type === "gate") detector.gateDb = m.gateDb;
  else {
    locked = false;
    revision = m.revision;
    if (detector instanceof BassDetector === (m.instrument === "bass")) detector.reset();
    else detector = create(m.instrument, detector.sampleRate, detector.gateDb);
  }
};
