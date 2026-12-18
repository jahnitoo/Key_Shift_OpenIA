import { useState } from "react";
import { isBluetooth } from "../audio/mic";
import type { Microphone, Proposal } from "../audio/useMicrophone";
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

function Choices({ proposal, mic, onManual, onAdd }: CaptureProps & { proposal: Proposal }) {
  const [selected, setSelected] = useState(0);
  const chord = proposal.chords[selected];
  const name = chordName(chord);
  return (
    <>
      <div className="reading" aria-live="polite">
        <strong className={name.length > 6 ? "long" : ""} data-testid="proposal">
          {name}
        </strong>
        <span>{selected ? "Autre interprétation" : "Confiance " + proposal.confidence + "/100"}</span>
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
      <div className="transport">
        <button className="primary" onClick={() => onAdd(chord)}>
          <Icon name="check" />
          Valider {name}
        </button>
        <button className="pill" onClick={mic.clear}>
          <Icon name="reset" />
          Rejouer
        </button>
      </div>
    </>
  );
}

export function Capture(props: CaptureProps) {
  const { mic, onManual, prefs } = props;
  const on = mic.state === "on";
  const off = mic.state === "off";
  const level = Math.min(1, Math.max(0, (mic.level + 80) / 80));
  const help = mic.error && MIC_HELP[mic.error.code];
  const message = off
    ? "Jouez un accord ou saisissez-le à la main."
    : !on
      ? "Autorisez l’accès au micro…"
      : mic.pending
        ? "Analyse en cours…"
        : mic.unknown
          ? "Accord incertain. Rejouez-le ou saisissez-le."
          : "Grattez un accord et laissez-le sonner.";
  return (
    <section aria-label="Capture" className="capture">
      <div className="well scope">
        <div className="scope-toolbar">
          <button
            className={"mic-state " + (on ? "on" : "")}
            onClick={off ? mic.start : mic.stop}
            aria-label={off ? "Ouvrir le micro" : "Couper le micro"}
          >
            <span className="led" />
            {off ? "Micro coupé" : on ? "Micro actif" : "Ouverture…"}
            {prefs.tuning === -1 && " · Eb"}
          </button>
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
        {mic.proposal ? (
          <Choices {...props} proposal={mic.proposal} />
        ) : (
          <>
            <div className="signal">
              <Strings scale={on ? 0.08 + level * 1.35 : 0.84} />
              <button
                className={"mic-icon " + (on ? "live" : "")}
                aria-label={off ? "Écouter la guitare" : "Arrêter l’écoute"}
                onClick={off ? mic.start : mic.stop}
              >
                <Icon name={off ? "mic" : "stop"} size={32} />
              </button>
              <Strings scale={on ? 0.08 + level * 1.35 : 0.84} />
            </div>
            <div role="status" className="prompt">
              {message}
            </div>
            <div className="transport">
              <button className={off ? "primary" : "pill active"} onClick={off ? mic.start : mic.stop}>
                <Icon name={off ? "mic" : "stop"} size={18} />
                {off ? "Activer le micro" : on ? "Couper le micro" : "Annuler"}
              </button>
              <button className="pill" onClick={() => onManual()}>
                <Icon name="edit" size={18} />
                Saisie manuelle
              </button>
            </div>
          </>
        )}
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
