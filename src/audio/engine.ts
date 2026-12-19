// Écoute du micro : micro → AudioWorklet (capture brute) → Web Worker (attaques, reconnaissance d'accord).
// Repris de What The Freq (lui-même repris de Tune That Drum MF), sans AnalyserNode.
import workletUrl from "./capture.worklet.ts?worker&url";
import type { Instrument } from "../theory/chords";
import { appliedSettings, MicError, openMic, type AppliedSettings } from "./mic";
import type { FromWorker, ToWorker, Recognition } from "./protocol";

export interface EngineHandlers {
  onLevel: (db: number) => void;
  onFailure: () => void;
  onOnset: () => void;
  onResult: (a: Recognition) => void;
}

export class Engine {
  private revision = 0;
  constructor(private instrument: Instrument) {}
  private stopped = false;
  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private node: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private mute: GainNode | null = null;
  settings: AppliedSettings | null = null;

  /** `ctx` doit avoir été créé dans le gestionnaire du clic (voir audioContext()). */
  async start(ctx: AudioContext, deviceId: string | undefined, gateDb: number, h: EngineHandlers): Promise<void> {
    try {
      const stream = await openMic(deviceId);
      // L'utilisateur peut avoir quitté la page pendant la demande d'autorisation.
      if (this.stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = h.onFailure;
      this.settings = appliedSettings(stream);
      await Promise.all([ctx.resume(), ctx.audioWorklet.addModule(workletUrl)]);
      if (this.stopped) return;
      const source = ctx.createMediaStreamSource(stream);
      this.source = source;
      const node = new AudioWorkletNode(ctx, "capture", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        channelCountMode: "explicit",
      });
      this.node = node;
      node.onprocessorerror = h.onFailure;
      const chan = new MessageChannel();
      node.port.postMessage({ type: "port", port: chan.port1 }, [chan.port1]);
      source.connect(node);
      // Une sortie muette garde le worklet dans le graphe actif sur tous les navigateurs.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      node.connect(mute).connect(ctx.destination);
      this.mute = mute;

      const worker = new Worker(new URL("./dsp.worker.ts", import.meta.url), { type: "module" });
      this.worker = worker;
      worker.onerror = h.onFailure;
      worker.onmessage = (e: MessageEvent<FromWorker>) => {
        const m = e.data;
        if (m.type === "level") h.onLevel(m.db);
        else if (m.revision !== this.revision) return;
        else if (m.type === "onset") h.onOnset();
        else if (m.type === "result") h.onResult(m.analysis);
      };
      const init: ToWorker = {
        type: "live",
        port: chan.port2,
        sampleRate: ctx.sampleRate,
        gateDb,
        instrument: this.instrument,
        revision: this.revision,
      };
      worker.postMessage(init, [chan.port2]);
    } catch (e) {
      this.stop();
      if (e instanceof MicError) throw e;
      throw new MicError("unknown", String((e as Error)?.message ?? e));
    }
  }

  setGate(gateDb: number) {
    this.worker?.postMessage({ type: "gate", gateDb } satisfies ToWorker);
  }
  reset(instrument = this.instrument) {
    // Ignorer un résultat encore en transit de la prise précédente.
    this.instrument = instrument;
    this.revision++;
    this.worker?.postMessage({ type: "reset", instrument, revision: this.revision } satisfies ToWorker);
  }

  stop(): void {
    this.stopped = true;
    this.worker?.terminate();
    this.node?.port.postMessage({ type: "stop" });
    this.node?.disconnect();
    this.source?.disconnect();
    this.mute?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.worker = null;
    this.node = null;
    this.source = null;
    this.mute = null;
    this.stream = null;
    this.settings = null;
  }
}
