import { useEffect, useRef, useState } from "react";
import { audioContext, resumeAudio } from "./ctx";
import { Engine } from "./engine";
import { listInputs, MicError, type AppliedSettings } from "./mic";
import { useWakeLock } from "../lib/wakeLock";
import { transpose, type Entry, type Instrument } from "../theory/chords";
import { tuningFor, type Prefs } from "../lib/prefs";

export interface Proposal {
  chords: Entry[];
  confidence: number;
}

export function useMicrophone(prefs: Prefs) {
  const engine = useRef<Engine | null>(null);
  const [state, setState] = useState<"off" | "starting" | "on">("off");
  const [error, setError] = useState<MicError | null>(null);
  const [settings, setSettings] = useState<AppliedSettings | null>(null);
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [level, setLevel] = useState(-100);
  const [pending, setPending] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const locked = useRef(false);
  const wake = useWakeLock(prefs.keepAwake && state === "on");

  function clear(instrument?: Instrument) {
    locked.current = false;
    setProposal(null);
    setUnknown(false);
    setPending(false);
    engine.current?.reset(instrument);
  }

  function stop() {
    engine.current?.stop();
    engine.current = null;
    setState("off");
    setPending(false);
    setLevel(-100);
    setError(null);
  }

  async function start() {
    stop();
    // L’interrupteur du micro ne doit ni ajouter ni effacer la proposition.
    if (!locked.current) clear();
    const session = new Engine(prefs.instrument);
    engine.current = session;
    const active = () => engine.current === session;
    const fail = (e: unknown) => {
      if (!active()) return;
      stop();
      setError(e instanceof MicError ? e : new MicError("unknown"));
    };
    setState("starting");
    try {
      await session.start(audioContext(), prefs.deviceId || undefined, prefs.gateDb, {
        onFailure: () => fail(new MicError("busy")),
        onLevel: (db) => {
          if (active()) setLevel(db);
        },
        onOnset: () => {
          if (active() && !locked.current) setPending(true);
        },
        onResult: (analysis) => {
          if (!active() || locked.current) return;
          setPending(false);
          setUnknown(!analysis.recognized);
          if (!analysis.recognized) return;
          // Une proposition stable reste affichée même si une autre corde sonne.
          locked.current = true;
          setProposal({
            chords: analysis.candidates.map((c) =>
              transpose(c.chord, -tuningFor(prefs, c.chord.quality === "note" ? "bass" : "guitar")),
            ),
            confidence: analysis.confidence,
          });
        },
      });
      if (!active()) return;
      setState("on");
      setSettings(session.settings);
      setInputs(await listInputs());
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    void listInputs().then(setInputs);
    function onVisible() {
      if (document.visibilityState === "visible" && engine.current) resumeAudio();
    }
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", onVisible);
      engine.current?.stop();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.setGate(prefs.gateDb);
  }, [prefs.gateDb, state]);
  return { state, wake, level, error, proposal, pending, unknown, settings, inputs, start, stop, clear };
}

export type Microphone = ReturnType<typeof useMicrophone>;
