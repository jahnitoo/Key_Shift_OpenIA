import { useMemo, useState } from "react";
import type { Section } from "../lib/library";
import { chordName, NOTES, pc, transpose } from "../theory/chords";
import { degreeName, estimateKey, keys, keyName, type Key } from "../theory/degrees";
import { Icon } from "./Icons";

interface Props {
  section: Section;
  shift: number;
}

export function DegreeLine({ section, shift, onOpen }: Props & { onOpen: () => void }) {
  const { chords, tonality } = section;
  const key = useMemo(() => tonality ?? estimateKey(chords), [chords, tonality]);
  const degrees = useMemo(() => (key ? chords.map((c) => degreeName(c, key)).join(" – ") : ""), [chords, key]);
  if (!key || !chords.length) return null;
  const origin = NOTES[key.tonic];
  const moved = NOTES[pc(key.tonic + shift)];
  const label = key.mode === "open" ? "Centre " + origin : origin + (key.mode === "major" ? " maj." : " min.");
  return (
    <button
      className="degree-line"
      onClick={onOpen}
      aria-label={
        "Tonalité et degrés, " +
        (tonality ? "" : "estimation ") +
        keyName(key) +
        (origin !== moved ? " vers " + keyName(key, shift) : "") +
        ", " +
        degrees
      }
    >
      <span className="key-label">
        {!tonality && "≈ "}
        {label}
        {origin !== moved && " → " + moved}
      </span>
      <span className="numerals" data-testid="degrees">
        {degrees}
      </span>
      <Icon name="next" size={14} />
    </button>
  );
}

export function DegreeDetail({ section, shift, onApply }: Props & { onApply: (key?: Key) => void }) {
  const [manual, setManual] = useState(section.tonality);
  const automatic = useMemo(() => estimateKey(section.chords), [section.chords]);
  const key = manual ?? automatic;
  const hasNotes = section.chords.some((c) => c.quality === "note");
  const hasChords = section.chords.some((c) => c.quality !== "note");
  return (
    <div className="degree-detail">
      <label>
        Tonalité d’origine
        <select
          value={manual ? keyName(manual) : ""}
          onChange={(e) => setManual(keys.find((k) => keyName(k) === e.target.value))}
        >
          <option value="">Automatique{automatic && " · " + keyName(automatic)}</option>
          {keys.map((k) => (
            <option key={keyName(k)}>{keyName(k)}</option>
          ))}
        </select>
      </label>
      {!manual && (
        <p>
          {automatic?.mode === "open"
            ? hasNotes
              ? "Le centre est estimé à partir des notes. Choisissez une tonalité si vous connaissez le mode."
              : "Les power chords ne précisent pas le mode. La gamme majeure sert ici de repère."
            : "La tonalité est estimée pour cette section. Vous pouvez choisir une autre lecture."}
        </p>
      )}
      {key && (
        <>
          <h3>
            {section.name} · {keyName(key, shift)}
          </h3>
          <div className="degree-grid">
            {section.chords.map((c, i) => (
              <div key={i}>
                <span>{chordName(transpose(c, shift))}</span>
                <strong>{degreeName(c, key)}</strong>
              </div>
            ))}
          </div>
        </>
      )}
      {hasNotes && (
        <p>
          Pour les notes de basse, les chiffres romains indiquent la position dans la gamme
          {key?.mode === "open" ? " majeure de référence" : ""}, quelle que soit l’octave.
        </p>
      )}
      {hasChords && (
        <p>Les accords majeurs sont en majuscules, les mineurs en minuscules. Le ⁵ indique un power chord.</p>
      )}
      <button className="primary full" onClick={() => onApply(manual)}>
        <Icon name="check" />
        Appliquer
      </button>
    </div>
  );
}
