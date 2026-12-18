import { useState } from "react";
import { isBluetooth } from "../audio/mic";
import type { Microphone } from "../audio/useMicrophone";
import { MIC_HELP } from "../lib/micHelp";
import type { Prefs } from "../lib/prefs";
import { chordName, type Chord } from "../theory/chords";
import { Icon } from "./Icons";

// Motif de cordes, indépendant du vumètre. En écoute, l'amplitude suit le RMS.
const strings = Array.from({ length: 9 }, (_, j) =>
  Array.from({ length: 361 }, (_, i) => {
    const x = i / 360;
    const envelope = Math.sin(Math.PI * x) ** 2 * (0.66 + 0.34 * Math.cos(4 * Math.PI * x));
    const y = envelope * Math.sin(x * 7 * Math.PI + j * 0.39) * 55;
    return (i ? "L" : "M") + i + " " + y.toFixed(2);
  }).join(""),
);

function Strings({ scale }: { scale: number }) {
  return (
    <svg className="strings" preserveAspectRatio="none" viewBox="0 -62 360 124" aria-hidden="true">
      <g style={{ transform: "scaleY(" + scale + ")" }}>
        {strings.map((d, i) => (
          <path key={i} d={d} strokeOpacity={i === 0 || i === 8 ? 0.9 : 0.5} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

type CaptureProps = {
  mic: Microphone;
  prefs: Prefs;
  onManual: (chord?: Chord) => void;
  onAdd: (chord: Chord) => void;
};

function Reading({ mic, onManual, onAdd }: CaptureProps) {
  const [selected, setSelected] = useState(0);
  const proposal = mic.proposal;
  const chord = proposal?.chords[selected];
  const name = chord && chordName(chord);
  const level = Math.min(1, Math.max(0, (mic.level + 80) / 80));
  const scale = mic.state === "on" ? 0.1 + level * 1.35 : 0.84;
  const message =
    mic.state === "off"
      ? "Majeur, mineur ou power chord"
      : mic.state === "starting"
        ? "Autorisez l’accès au micro…"
        : mic.pending
          ? "Analyse en cours…"
          : mic.unknown
            ? "Accord incertain. Rejouez-le ou saisissez-le."
            : "Grattez un accord et laissez-le sonner.";
  return (
    <>
      <div className="signal">
        <Strings scale={scale} />
        {proposal ? (
          <div className="reading" aria-live="polite">
            <strong data-testid="proposal">{name}</strong>
            <span>{selected ? "Type modifié" : "Confiance " + proposal.confidence + "/100"}</span>
          </div>
        ) : (
          <span className="idle-note" aria-hidden="true">
            –
          </span>
        )}
        <Strings scale={scale} />
      </div>
      {proposal ? (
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
      ) : (
        <div role="status" className="prompt">
          {message}
        </div>
      )}
      <div className="transport">
        {proposal ? (
          <button className="pill" onClick={mic.clear}>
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
          <span className={"mic-state " + (on ? "on" : "")}>
            <span className="led" />
            <span className="mic-label">{off ? "Micro coupé" : on ? "Micro actif" : "Ouverture…"}</span>
            {prefs.tuning === -1 && "Eb"}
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
