import { LIMIT, type Draft } from "../lib/library";
import { chordName, transpose } from "../theory/chords";
import { DegreeLine } from "./Degrees";
import { Icon } from "./Icons";
import { SafeSlider } from "./SafeSlider";

export const signed = (n: number) => (n === 0 ? "0" : (n < 0 ? "−" : "+") + Math.abs(n));
const unit = (n: number) => (Math.abs(n) > 1 ? "demi-tons" : "demi-ton");

interface Props {
  draft: Draft;
  bass: boolean;
  onEdit: (i: number) => void;
  onShift: (shift: number) => void;
  onSave: () => void;
  onAdd: () => void;
  dirty: boolean;
  onSwitch: (index: number) => void;
  onSection: (create: boolean) => void;
  onCopy: () => void;
  onClear: () => void;
  onOverview: () => void;
  onDegrees: () => void;
}

export function Progression({
  draft,
  bass,
  onEdit,
  onShift,
  onSave,
  onAdd,
  dirty,
  onSwitch,
  onSection,
  onCopy,
  onClear,
  onOverview,
  onDegrees,
}: Props) {
  const { name, sections, active, shift } = draft;
  const { chords } = sections[active];
  const count = chords.length;
  const hasChords = sections.some((s) => s.chords.length);
  return (
    <>
      <section className="progression panel" aria-label="Progression">
        <div className="section-head">
          <h2 title={name || undefined}>{name || "Ma session"}</h2>
          <button className="text-button save" onClick={onSave} disabled={!dirty && !draft.id}>
            <Icon name="save" size={18} />
            {dirty || !draft.id ? "Enregistrer" : "Enregistrée"}
          </button>
        </div>
        <div className="tabs" role="group" aria-label="Sections de la session">
          {sections.map((s, i) => (
            <div className={"section-tab" + (i === active ? " current" : "")} key={i}>
              <button aria-pressed={i === active} onClick={() => onSwitch(i)} title={s.name}>
                <span>{s.name}</span>
              </button>
              {i === active && (
                <button
                  className="rename"
                  aria-label={"Renommer " + s.name}
                  title="Modifier la section"
                  onClick={() => onSection(false)}
                >
                  <Icon name="edit" size={16} />
                </button>
              )}
            </div>
          ))}
          <button
            className="new-section"
            onClick={() => onSection(true)}
            aria-label="Ajouter une section"
            title="Ajouter une section"
          >
            <Icon name="plus" size={16} />
            <span>Section</span>
          </button>
        </div>
        <div className="legend">
          <span>Original</span>
          <span>Transposé</span>
          <button className="text-button" disabled={!hasChords} onClick={onOverview}>
            <Icon name="expand" size={16} />
            Vue complète
          </button>
        </div>
        <div className={"comparison well" + (count > 4 ? " dense" : "")}>
          {chords.map((c, i) => {
            const original = chordName(c);
            const moved = chordName(transpose(c, shift));
            return (
              <button
                className="pair"
                key={i}
                onClick={() => onEdit(i)}
                aria-label={`${c.quality === "note" ? "Note" : "Accord"} ${i + 1}, ${original} vers ${moved}. Modifier`}
              >
                <span data-testid="original">{original}</span>
                <span data-testid="transposed">{moved}</span>
              </button>
            );
          })}
          {Array.from({ length: Math.max(0, 4 - count) }, (_, i) => (
            <div key={"slot" + i} className="pair empty" aria-hidden="true">
              <span>–</span>
              <span>–</span>
            </div>
          ))}
        </div>
        <DegreeLine section={sections[active]} shift={shift} onOpen={onDegrees} />
        <div className="section-actions">
          <button className="text-button" onClick={onCopy} disabled={!hasChords}>
            <Icon name="copy" size={17} />
            Copier
          </button>
          <button className="text-button danger" disabled={!count} onClick={onClear}>
            <Icon name="remove" size={17} />
            Vider
          </button>
          <button className="text-button" onClick={onAdd} aria-label={bass ? "Ajouter une note" : "Ajouter un accord"}>
            <Icon name="plus" size={18} />
            {bass ? "Note" : "Accord"}
          </button>
        </div>
      </section>
      <section className="transpose panel" aria-label="Transposition">
        <div className="section-head">
          <h2>Transposition</h2>
          <div className="shift-value">
            <strong data-testid="shift">{signed(shift)}</strong> {unit(shift)}
          </div>
          <button
            className="round"
            disabled={shift === 0}
            onClick={() => onShift(0)}
            aria-label="Revenir à l’original"
            title="Revenir à l’original"
          >
            <Icon name="reset" />
          </button>
        </div>
        <div className="fader">
          <button
            className="round step"
            aria-label="Un demi-ton plus aigu"
            disabled={shift === LIMIT}
            onClick={() => onShift(shift + 1)}
          >
            <Icon name="plus" size={24} />
          </button>
          <div className="fader-track">
            <SafeSlider
              min={-LIMIT}
              max={LIMIT}
              step={1}
              value={shift}
              onChange={onShift}
              reversed
              ariaLabel="Transposition en demi-tons"
              valueText={signed(shift) + " " + unit(shift)}
            />
            <div className="graduations" aria-hidden="true">
              {Array.from({ length: LIMIT * 2 + 1 }, (_, i) => (
                <i key={i} className={i % 6 ? "" : "major"}>
                  {i % 6 === 0 && <span>{signed(LIMIT - i)}</span>}
                </i>
              ))}
            </div>
          </div>
          <button
            className="round step"
            aria-label="Un demi-ton plus grave"
            disabled={shift === -LIMIT}
            onClick={() => onShift(shift - 1)}
          >
            <Icon name="minus" size={24} />
          </button>
        </div>
      </section>
    </>
  );
}
