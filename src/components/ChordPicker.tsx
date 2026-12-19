import { useState } from "react";
import { chordName, NOTES, CAPTURE_QUALITIES, type Entry } from "../theory/chords";
import { Icon } from "./Icons";

interface Props {
  initial?: Entry;
  index?: number;
  count: number;
  onApply: (c: Entry, position: number) => void;
  onDelete: () => void;
}

export function ChordPicker({ initial, index, count, onApply, onDelete }: Props) {
  const [chord, setChord] = useState<Entry>(initial ?? { root: 0, quality: "" });
  const [position, setPosition] = useState(index ?? count);
  const editing = index !== undefined;
  const legacy =
    chord.quality !== "note" && (chord.bass !== undefined || !CAPTURE_QUALITIES.some((q) => q === chord.quality));
  const preview: Entry =
    chord.quality !== "note" && chord.bass === chord.root ? { root: chord.root, quality: chord.quality } : chord;
  return (
    <div className="picker">
      <h3>{chord.quality === "note" ? "Note" : "Fondamentale"}</h3>
      <div className="note-grid" role="group" aria-label={chord.quality === "note" ? "Note" : "Fondamentale"}>
        {NOTES.map((note, i) => (
          <button
            key={i}
            aria-pressed={chord.root === i}
            onClick={() =>
              setChord(
                chord.quality === "note" ? { ...chord, root: i } : { root: i, quality: legacy ? "" : chord.quality },
              )
            }
          >
            {note}
          </button>
        ))}
      </div>
      {chord.quality === "note" ? (
        <>
          <h3>Octave</h3>
          <div className="note-grid octaves" role="group" aria-label="Octave">
            {[0, 1, 2, 3, 4].map((octave) => (
              <button
                key={octave}
                aria-pressed={chord.octave === octave}
                onClick={() => setChord({ ...chord, octave })}
              >
                {octave}
              </button>
            ))}
          </div>
          <p>En standard, les cordes à vide donnent E1, A1, D2 et G2. La cinquième corde grave donne B0.</p>
        </>
      ) : (
        <>
          <h3>Type d’accord</h3>
          <div className="quality-grid" role="group" aria-label="Type d’accord">
            {CAPTURE_QUALITIES.map((q) => (
              <button
                key={q}
                aria-pressed={!legacy && chord.quality === q}
                onClick={() => setChord({ root: chord.root, quality: q })}
              >
                {q === "5" ? "Power (5)" : q === "m" ? "Mineur" : "Majeur"}
              </button>
            ))}
          </div>
          {legacy && <p>Ancien accord {chordName(chord)}. Choisissez un type pour le remplacer.</p>}
        </>
      )}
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
