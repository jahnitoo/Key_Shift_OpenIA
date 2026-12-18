import { useState } from "react";
import { chordName, NOTES, QUALITIES, type Chord } from "../theory/chords";
import { Icon } from "./Icons";

interface Props {
  initial?: Chord;
  index?: number;
  count: number;
  onApply: (c: Chord, position: number) => void;
  onDelete: () => void;
}

export function ChordPicker({ initial, index, count, onApply, onDelete }: Props) {
  const [chord, setChord] = useState<Chord>(initial ?? { root: 0, quality: "" });
  const [position, setPosition] = useState(index ?? count);
  const editing = index !== undefined;
  const options = QUALITIES.slice(0, 8);
  const preview = chord.bass === chord.root ? { root: chord.root, quality: chord.quality } : chord;
  return (
    <div className="picker">
      <h3>Fondamentale</h3>
      <div className="note-grid" role="group" aria-label="Fondamentale">
        {NOTES.map((note, i) => (
          <button key={i} aria-pressed={chord.root === i} onClick={() => setChord({ ...chord, root: i })}>
            {note}
          </button>
        ))}
      </div>
      <h3>Type d’accord</h3>
      <div className="quality-grid" role="group" aria-label="Type d’accord">
        {options.map((q) => (
          <button key={q} aria-pressed={chord.quality === q} onClick={() => setChord({ ...chord, quality: q })}>
            {q || "Maj"}
          </button>
        ))}
      </div>
      <div className="selects">
        <label>
          Autres types
          <select
            value={options.includes(chord.quality) ? "-" : chord.quality}
            onChange={(e) => setChord({ ...chord, quality: e.target.value as Chord["quality"] })}
          >
            <option value="-" disabled>
              Choisir…
            </option>
            {QUALITIES.slice(options.length).map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <label>
          Basse
          <select
            value={chord.bass ?? ""}
            onChange={(e) => setChord({ ...chord, bass: e.target.value === "" ? undefined : Number(e.target.value) })}
          >
            <option value="">Fondamentale</option>
            {NOTES.map((note, i) => (
              <option key={i} value={i}>
                {note}
              </option>
            ))}
          </select>
        </label>
      </div>
      {editing && (
        <div className="move">
          <button
            className="pill"
            aria-label="Déplacer à gauche"
            disabled={!position}
            onClick={() => setPosition(position - 1)}
          >
            <Icon name="left" />
          </button>
          <span>
            {position + 1}/{count}
          </span>
          <button
            className="pill"
            aria-label="Déplacer à droite"
            disabled={position >= count - 1}
            onClick={() => setPosition(position + 1)}
          >
            <Icon name="right" />
          </button>
          <button className="text-button danger" onClick={onDelete}>
            <Icon name="remove" size={18} />
            Supprimer
          </button>
        </div>
      )}
      <button className="primary full" onClick={() => onApply(preview, position)}>
        <Icon name="check" />
        {editing ? "Appliquer" : "Valider"} {chordName(preview)}
      </button>
    </div>
  );
}
