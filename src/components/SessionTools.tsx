import { useLayoutEffect, useRef, useState } from "react";
import { addSection, removeSection, updateSection, type Draft, type Library } from "../lib/library";
import { chordName, transpose } from "../theory/chords";
import { Icon } from "./Icons";
import { signed } from "./Progression";

interface Props {
  draft: Draft;
  onApply: (next: Draft) => void;
}

export function SectionForm({
  draft,
  saved,
  onApply,
  creating,
}: Props & { saved: Library["saved"]; creating: boolean }) {
  const current = draft.sections[draft.active];
  const suggestions = ["Couplet", "Refrain", "Pont"];
  const nextName =
    suggestions.find((n) => !draft.sections.some((s) => s.name === n)) || "Section " + (draft.sections.length + 1);
  const [name, setName] = useState(creating ? nextName : current.name);
  const [source, setSource] = useState("");
  const sources = [
    ...draft.sections.map((s) => ({ label: s.name, chords: s.chords })),
    ...saved.flatMap((item) => item.sections.map((s) => ({ label: item.name + " · " + s.name, chords: s.chords }))),
  ].filter((s) => s.chords.length);
  return (
    <form
      className="save-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onApply(
          creating
            ? addSection(draft, name, source ? sources[Number(source)].chords : [])
            : updateSection(draft, { name: name.trim() }),
        );
      }}
    >
      <label>
        Nom de la section
        <input
          maxLength={60}
          required
          value={name}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="presets">
        {suggestions.map((n) => (
          <button type="button" className="pill" key={n} onClick={() => setName(n)}>
            {n}
          </button>
        ))}
      </div>
      {creating && sources.length > 0 && (
        <label>
          {sources.some((s) => s.chords.some((c) => c.quality === "note"))
            ? "Progression de départ"
            : "Accords de départ"}
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">Section vide</option>
            {sources.map((s, i) => (
              <option key={i} value={i}>
                {s.label} ({s.chords.length})
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="primary full" disabled={!name.trim()}>
        <Icon name="check" />
        {creating ? "Créer la section" : "Renommer"}
      </button>
      {!creating && draft.sections.length > 1 && (
        <button
          type="button"
          className="text-button full danger"
          onClick={() => {
            if (window.confirm("Supprimer la section « " + current.name + " » et ses accords de cette session ?"))
              onApply(removeSection(draft));
          }}
        >
          <Icon name="remove" size={18} />
          Supprimer cette section
        </button>
      )}
    </form>
  );
}

function Scope({
  draft,
  all,
  onScope,
  moved,
  onMoved,
}: {
  draft: Draft;
  all: boolean;
  onScope: (v: boolean) => void;
  moved: boolean;
  onMoved: (v: boolean) => void;
}) {
  return (
    <div className="scope-options">
      {draft.sections.length > 1 && (
        <div role="group" aria-label="Contenu" className="seg">
          <button aria-pressed={!all} onClick={() => onScope(false)}>
            Section active
          </button>
          <button aria-pressed={all} onClick={() => onScope(true)}>
            Session entière
          </button>
        </div>
      )}
      {draft.shift !== 0 && (
        <div role="group" aria-label="Tonalité" className="seg">
          <button aria-pressed={!moved} onClick={() => onMoved(false)}>
            Original
          </button>
          <button aria-pressed={moved} onClick={() => onMoved(true)}>
            Transposé {signed(draft.shift)}
          </button>
        </div>
      )}
    </div>
  );
}

export function Overview({ draft }: { draft: Draft }) {
  const [all, setAll] = useState(!draft.sections[draft.active].chords.length && draft.sections.length > 1);
  const [moved, setMoved] = useState(draft.shift !== 0);
  const box = useRef<HTMLDivElement>(null);
  const shift = moved ? draft.shift : 0;
  useLayoutEffect(() => {
    const el = box.current!;
    // Mesurer le texte réel, y compris les suffixes des anciennes sauvegardes.
    // Adapter la taille de toute la grille sans rogner la dernière ligne.
    const grids = Array.from(el.querySelectorAll<HTMLElement>(".overview-grid"), (grid) => {
      const longest = Array.from(grid.children).reduce((max, c) => Math.max(max, c.textContent?.length ?? 0), 0);
      return { grid, cell: Math.max(2.2, 0.61 * longest + 0.6), groups: Math.ceil(grid.children.length / 4) };
    });
    const resize = (size: number) => {
      el.style.fontSize = size + "px";
      const available = el.clientWidth / size;
      for (const { grid, cell, groups } of grids) {
        // Regrouper les accords par quatre quand la largeur le permet.
        const capacity = Math.floor((available + 0.15) / (cell + 0.15));
        const count = capacity >= 4 ? Math.min(groups, Math.floor(capacity / 4)) * 4 : Math.max(1, capacity);
        grid.style.setProperty("--columns", String(count));
      }
    };
    const fit = () => {
      if (!el.clientHeight || !el.clientWidth) return;
      let min = 1,
        max = 52;
      for (let i = 0; i < 10; i++) {
        const size = (min + max) / 2;
        resize(size);
        if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) min = size;
        else max = size;
      }
      resize(min);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    fit();
    document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [draft, all, shift]);
  return (
    <>
      <Scope draft={draft} all={all} onScope={setAll} moved={moved} onMoved={setMoved} />
      <div className={"overview" + (moved ? " shifted" : "")} ref={box}>
        {draft.sections.map(
          (s, k) =>
            (all || k === draft.active) && (
              <section key={k}>
                <h3>{s.name}</h3>
                <div className="overview-grid">
                  {s.chords.map((c, i) => (
                    <span key={i}>{chordName(transpose(c, shift))}</span>
                  ))}
                  {!s.chords.length && <span>–</span>}
                </div>
              </section>
            ),
        )}
      </div>
    </>
  );
}

export function CopySelection({ draft, onApply }: Props) {
  const [all, setAll] = useState(!draft.sections[draft.active].chords.length);
  const [moved, setMoved] = useState(draft.shift !== 0);
  const [excluded, setExcluded] = useState(new Set<string>());
  const [target, setTarget] = useState(draft.active);
  const [status, setStatus] = useState("");
  const preview = useRef<HTMLTextAreaElement>(null);
  const visible = draft.sections
    .map((section, i) => ({ ...section, index: i }))
    .filter((s) => (all || s.index === draft.active) && s.chords.length);
  const selected = visible
    .map((s) => ({ ...s, chords: s.chords.filter((_, i) => !excluded.has(s.index + "-" + i)) }))
    .filter((s) => s.chords.length);
  const chords = selected.flatMap((s) => s.chords);
  const shift = moved ? draft.shift : 0;
  const items = chords.length ? chords : visible.flatMap((s) => s.chords);
  const notes = items.filter((c) => c.quality === "note").length;
  const itemName = notes === 0 ? "accord" : notes === items.length ? "note" : "élément";
  const text = selected
    .map((s) => (all ? s.name + "\n" : "") + s.chords.map((c) => chordName(transpose(c, shift))).join(" "))
    .join("\n\n");
  function change(next: Set<string>) {
    setStatus("");
    setExcluded(next);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copié dans le presse-papiers.");
    } catch {
      const field = preview.current;
      if (!field) return;
      field.focus();
      field.select();
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {
        /* La sélection manuelle reste disponible. */
      }
      setStatus(
        copied
          ? "Copié dans le presse-papiers."
          : "Copie automatique indisponible. Utilisez la commande Copier sur le texte sélectionné.",
      );
    }
  }
  return (
    <div className="selection">
      <Scope
        draft={draft}
        all={all}
        onScope={(value) => {
          setAll(value);
          change(new Set());
        }}
        moved={moved}
        onMoved={(value) => {
          setMoved(value);
          setStatus("");
        }}
      />
      <div className="select-tools">
        <span>
          {chords.length} {itemName}
          {chords.length > 1 ? "s" : ""}
        </span>
        <button
          className="text-button"
          onClick={() =>
            change(
              excluded.size ? new Set() : new Set(visible.flatMap((s) => s.chords.map((_, i) => s.index + "-" + i))),
            )
          }
        >
          {excluded.size ? "Tout sélectionner" : "Tout désélectionner"}
        </button>
      </div>
      <div className="select-list">
        {visible.map((s) => (
          <section key={s.index}>
            <h3>{s.name}</h3>
            <div className="select-grid">
              {s.chords.map((c, i) => {
                const key = s.index + "-" + i;
                const label = chordName(transpose(c, shift));
                return (
                  <button
                    key={key}
                    className="pill"
                    aria-label={s.name + (c.quality === "note" ? ", note " : ", accord ") + (i + 1) + ", " + label}
                    aria-pressed={!excluded.has(key)}
                    onClick={() => {
                      const next = new Set(excluded);
                      if (next.has(key)) next.delete(key);
                      else next.add(key);
                      change(next);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <textarea
        aria-label="Texte à copier"
        ref={preview}
        readOnly
        rows={all ? 4 : 2}
        value={text}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button className="primary full" disabled={!chords.length} onClick={copy}>
        <Icon name="copy" size={18} />
        Copier la sélection
      </button>
      <p role="status">{status}</p>
      <div className="duplicate">
        <label>
          Dupliquer dans
          <select value={target} onChange={(e) => setTarget(Number(e.target.value))}>
            {draft.sections.map((s, i) => (
              <option key={i} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="pill"
          disabled={!chords.length}
          onClick={() => {
            // La transposition est commune à la session, conserver les originaux.
            onApply({
              ...updateSection(draft, { chords: [...draft.sections[target].chords, ...chords] }, target),
              active: target,
            });
          }}
        >
          Dupliquer
        </button>
      </div>
    </div>
  );
}
