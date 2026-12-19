import { useState } from "react";
import { isBluetooth } from "../audio/mic";
import type { Microphone } from "../audio/useMicrophone";
import { MIC_HELP } from "../lib/micHelp";
import { tuningFor, type Prefs } from "../lib/prefs";
import { chordName, type Entry, type Instrument } from "../theory/chords";
import { Icon } from "./Icons";

type CaptureProps = {
  mic: Microphone;
  prefs: Prefs;
  onInstrument: (instrument: Instrument) => void;
  onManual: (chord?: Entry) => void;
  onAdd: (chord: Entry) => void;
};

function Reading({ mic, prefs, onManual, onAdd }: CaptureProps) {
  const bass = prefs.instrument === "bass";
  const [selected, setSelected] = useState(0);
  const proposal = mic.proposal;
  const chord = proposal?.chords[selected];
  const name = chord && chordName(chord);
  const message =
    mic.state === "off"
      ? bass
        ? "Une note à la fois, avec son octave"
        : "Majeur, mineur ou power chord"
      : mic.state === "starting"
        ? "Autorisez l’accès au micro…"
        : mic.pending
          ? "Analyse en cours…"
          : mic.unknown
            ? bass
              ? "Note incertaine. Rejouez-la ou saisissez-la."
              : "Accord incertain. Rejouez-le ou saisissez-le."
            : bass
              ? "Jouez une note et laissez-la sonner."
              : "Grattez un accord et laissez-le sonner.";
  return (
    <>
      <div className="readout">
        {proposal ? (
          <>
            <div className="reading" aria-live="polite">
              <strong data-testid="proposal">{name}</strong>
              <span>{selected ? "Type modifié" : "Confiance " + proposal.confidence + "/100"}</span>
            </div>
            <div className="choices">
              {proposal.chords.map(
                (item, i) =>
                  i !== selected && (
                    <button key={i} className="pill" onClick={() => setSelected(i)}>
                      {chordName(item)}
                    </button>
                  ),
              )}
              <button className="pill" onClick={() => onManual(chord)}>
                Corriger
              </button>
            </div>
          </>
        ) : (
          <div role="status" className="prompt">
            {tuningFor(prefs) === -1 && "Eb · "}
            {message}
          </div>
        )}
      </div>
      <div className="transport">
        {proposal ? (
          <button className="pill" onClick={() => mic.clear()}>
            <Icon name="reset" />
            {mic.state === "on" ? "Rejouer" : "Écarter"}
          </button>
        ) : (
          <button className="pill" onClick={() => onManual()}>
            <Icon name="edit" size={18} />
            Saisie manuelle
          </button>
        )}
        <button className="primary" disabled={!chord} onClick={() => chord && onAdd(chord)}>
          <Icon name="check" />
          {name ? "Valider " + name : "Valider"}
        </button>
      </div>
    </>
  );
}

export function Capture(props: CaptureProps) {
  const { mic, prefs } = props;
  const on = mic.state === "on";
  const off = mic.state === "off";
  const level = Math.min(1, Math.max(0, (mic.level + 80) / 80));
  const help = mic.error && MIC_HELP[mic.error.code];
  return (
    <section aria-label="Capture" className="capture">
      <div className="well scope">
        <div className="scope-toolbar">
          <button className={"pill mic-command" + (on ? " live" : "")} onClick={off ? mic.start : mic.stop}>
            <Icon name={off ? "mic" : "stop"} size={18} />
            {off ? "Activer le micro" : on ? "Couper le micro" : "Annuler"}
          </button>
          <span className="mic-label" role="status">
            {off ? "Micro coupé" : on ? "Micro actif" : "Ouverture…"}
          </span>
          <div
            className="meter"
            aria-label="Niveau du micro"
            role="meter"
            aria-valuemin={-80}
            aria-valuemax={0}
            aria-valuenow={Math.round(80 * level - 80)}
          >
            <div className="meter-bars">
              <div style={{ width: level * 100 + "%" }} />
            </div>
            <i style={{ left: (prefs.gateDb + 80) / 0.8 + "%" }} />
          </div>
          <div className="instruments" role="group" aria-label="Instrument">
            <button aria-pressed={prefs.instrument === "guitar"} onClick={() => props.onInstrument("guitar")}>
              Guitare
            </button>
            <button aria-pressed={prefs.instrument === "bass"} onClick={() => props.onInstrument("bass")}>
              Basse
            </button>
          </div>
        </div>
        <Reading key={mic.proposal ? "proposed" : "idle"} {...props} />
      </div>
      {help && (
        <div className="warning" role="alert">
          <b>{help.title}</b>
          <ol>
            {help.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {on && mic.settings && isBluetooth(mic.settings.label) && (
        <div className="warning">Le Bluetooth peut couper les graves. Préférez le micro du téléphone.</div>
      )}
    </section>
  );
}
