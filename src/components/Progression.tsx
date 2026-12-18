import { useLayoutEffect, useRef, useState } from "react";
import { LIMIT, type Draft } from "../lib/library";
import { chordName, transpose } from "../theory/chords";
import { Icon } from "./Icons";
import { SafeSlider } from "./SafeSlider";

export const signed = (n: number) => (n === 0 ? "0" : (n < 0 ? "−" : "+") + Math.abs(n));
const unit = (n: number) => (Math.abs(n) > 1 ? "demi-tons" : "demi-ton");

interface Props {
  draft: Draft;
  onEdit: (i: number) => void;
  onShift: (shift: number) => void;
  onSave: () => void;
  onAdd: () => void;
  dirty: boolean;
}

export function Progression({ draft, onEdit, onShift, onSave, onAdd, dirty }: Props) {
  const { name, chords, shift } = draft;
  const count = chords.length;
  const strip = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const row = strip.current!;
    const check = () => setOverflow(row.scrollWidth > row.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(row);
    return () => observer.disconnect();
  }, [chords, shift]);
  const oldCount = useRef(count);
  useLayoutEffect(() => {
    const row = strip.current;
    if (row) row.scrollLeft = 0;
  }, [draft.id]);
  useLayoutEffect(() => {
    const row = strip.current;
    if (row && count > oldCount.current) row.scrollLeft = row.scrollWidth;
    oldCount.current = count;
  }, [count]);

  return (
    <>
      <section className="progression panel" aria-label="Progression">
        <div className="section-head">
          <h2 title={name || undefined}>{name || "Progression"}</h2>
          <span className="count" aria-label={count + " accords"}>
            {count}
          </span>
          <button className="text-button save" onClick={onSave} disabled={!count}>
            <Icon name="save" size={18} />
            {dirty || !draft.id ? "Enregistrer" : "Enregistrée"}
          </button>
          <button className="round" onClick={onAdd} aria-label="Ajouter un accord" title="Ajouter un accord">
            <Icon name="plus" />
          </button>
        </div>
        <div className="comparison well">
          <div className="row-headings">
            <span>Original</span>
            <span>Transposé</span>
          </div>
          <div className="columns" ref={strip}>
            {chords.map((c, i) => {
              const original = chordName(c);
              const moved = chordName(transpose(c, shift));
              return (
                <button
                  className="pair"
                  key={i}
                  onClick={() => onEdit(i)}
                  aria-label={`Accord ${i + 1}, ${original} vers ${moved}. Modifier`}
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
        </div>
        <div className="hint">
          {overflow
            ? "Balayez pour défiler. Touchez pour modifier."
            : count
              ? "Touchez un accord pour le modifier."
              : "Les accords validés apparaîtront ici."}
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
