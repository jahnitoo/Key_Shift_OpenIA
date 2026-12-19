import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMicrophone } from "./audio/useMicrophone";
import { Capture } from "./components/Capture";
import { ChordPicker } from "./components/ChordPicker";
import { DegreeDetail } from "./components/Degrees";
import { Icon } from "./components/Icons";
import { Progression, signed } from "./components/Progression";
import { CopySelection, Overview, SectionForm } from "./components/SessionTools";
import { Settings } from "./components/Settings";
import {
  blank,
  clampShift,
  hasEdits,
  loadLibrary,
  saveLibrary,
  saveSession,
  snapshot,
  updateSection,
  type Draft,
  type Library,
} from "./lib/library";
import { loadPrefs, savePrefs, type Prefs } from "./lib/prefs";
import { moveChord, type Entry } from "./theory/chords";

type View =
  | { kind: "library" | "settings" | "save" | "new-section" | "section" | "copy" | "overview" | "degrees" }
  | { kind: "picker"; initial?: Entry; index?: number };

function Sheet({
  title,
  close,
  children,
  expanded,
}: {
  expanded?: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={expanded ? "expanded" : undefined}
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <div className="section-head">
          <h2 id="sheet-title">{title}</h2>
          <button className="round" onClick={close} aria-label="Fermer">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function App() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [library, setLibrary] = useState(loadLibrary);
  const [storageError, setStorageError] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [name, setName] = useState("");
  const mic = useMicrophone(prefs);
  const { draft, saved } = library;
  const section = draft.sections[draft.active];
  const { chords } = section;
  const dirty = hasEdits(library);
  const bass = prefs.instrument === "bass";
  const pickingNote = view?.kind === "picker" && (view.initial ? view.initial.quality === "note" : bass);
  function changePrefs(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
  }

  useEffect(() => {
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    const back = () => setView(null);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  function open(next: View) {
    history.pushState({ sheet: true }, "", "#" + next.kind);
    setView(next);
  }
  function close() {
    setView(null);
    if (history.state?.sheet) history.back();
  }

  function store(next: Library) {
    setLibrary(next);
    setStorageError(!saveLibrary(next));
  }
  const edit = (patch: Partial<Draft>) => store({ ...library, draft: { ...draft, ...patch } });
  function setChords(next: Entry[]) {
    edit(updateSection(draft, next.length ? { chords: next } : { chords: [], tonality: undefined }));
  }
  function apply(next: Draft) {
    edit(next);
    close();
  }
  function load(next: Draft) {
    if (dirty && !window.confirm("Remplacer la session en cours ? Vos modifications non enregistrées seront perdues."))
      return;
    mic.stop();
    mic.clear();
    store({ saved, draft: snapshot(next) });
    if (view) close();
  }
  function add(c: Entry) {
    setChords([...chords, c]);
    mic.clear();
  }
  function save(copy: boolean) {
    if (!name.trim()) return;
    store(saveSession(library, name, copy));
    close();
  }

  return (
    <main className="app">
      <header className="hdr">
        <div className="brand">
          <img src="./mark.svg" width="40" height="40" alt="" />
          <div>
            <h1>KeyShift</h1>
            <div className="baseline">Same progression. Different key.</div>
          </div>
        </div>
        <small className="version">
          v{__APP_VERSION__} · {__COMMIT__}
          <br />
          {__BUILD_DATE__}
        </small>
        <button className="pill library-btn" aria-label="Mes sessions" onClick={() => open({ kind: "library" })}>
          <Icon name="folder" />
          <span>Mes sessions</span>
        </button>
        <button className="round" aria-label="Réglages" title="Réglages" onClick={() => open({ kind: "settings" })}>
          <Icon name="settings" size={23} />
        </button>
      </header>

      <Capture
        mic={mic}
        prefs={prefs}
        onInstrument={(instrument) => {
          if (prefs.instrument === instrument) return;
          mic.clear(instrument);
          changePrefs({ instrument });
        }}
        onAdd={add}
        onManual={(initial) => open({ kind: "picker", initial })}
      />
      {storageError && (
        <div role="alert" className="warning">
          Stockage local indisponible. Vos changements restent en mémoire uniquement jusqu’à la fermeture de cette page.
        </div>
      )}
      <Progression
        draft={draft}
        bass={bass}
        dirty={dirty || storageError}
        onEdit={(index) => open({ kind: "picker", initial: chords[index], index })}
        onShift={(shift) => edit({ shift: clampShift(shift) })}
        onAdd={() => open({ kind: "picker" })}
        onSwitch={(active) => {
          if (active !== draft.active) edit({ active });
        }}
        onSection={(create) => open({ kind: create ? "new-section" : "section" })}
        onCopy={() => open({ kind: "copy" })}
        onDegrees={() => open({ kind: "degrees" })}
        onOverview={() => open({ kind: "overview" })}
        onClear={() => {
          if (!window.confirm("Vider « " + section.name + " » ? Tout son contenu sera retiré.")) return;
          setChords([]);
          mic.clear();
        }}
        onSave={() => {
          setName(draft.name || "Session " + (saved.length + 1));
          open({ kind: "save" });
        }}
      />

      {(view?.kind === "section" || view?.kind === "new-section") && (
        <Sheet title={view.kind === "section" ? "Modifier la section" : "Nouvelle section"} close={close}>
          <SectionForm draft={draft} saved={saved} onApply={apply} creating={view.kind === "new-section"} />
        </Sheet>
      )}
      {view?.kind === "copy" && (
        <Sheet
          title={
            draft.sections.some((s) => s.chords.some((c) => c.quality === "note"))
              ? "Copier la sélection"
              : "Copier des accords"
          }
          close={close}
        >
          <CopySelection draft={draft} onApply={apply} />
        </Sheet>
      )}
      {view?.kind === "degrees" && (
        <Sheet title="Tonalité et degrés" close={close}>
          <DegreeDetail
            section={section}
            shift={draft.shift}
            onApply={(tonality) => apply(updateSection(draft, { tonality }))}
          />
        </Sheet>
      )}
      {view?.kind === "overview" && (
        <Sheet expanded title={draft.name || "Vue complète"} close={close}>
          <Overview draft={draft} />
        </Sheet>
      )}
      {view?.kind === "picker" && (
        <Sheet
          title={
            view.index === undefined
              ? pickingNote
                ? "Ajouter une note"
                : "Ajouter un accord"
              : (pickingNote ? "Modifier la note " : "Modifier l’accord ") + (view.index + 1)
          }
          close={close}
        >
          <ChordPicker
            initial={view.initial ?? (pickingNote ? { root: 4, quality: "note", octave: 1 } : undefined)}
            index={view.index}
            count={chords.length}
            onApply={(c, position) => {
              const index = view.index;
              if (index === undefined) add(c);
              else
                setChords(
                  moveChord(
                    chords.map((item, i) => (i === index ? c : item)),
                    index,
                    position,
                  ),
                );
              close();
            }}
            onDelete={() => {
              setChords(chords.filter((_, i) => i !== view.index));
              close();
            }}
          />
        </Sheet>
      )}

      {view?.kind === "save" && (
        <Sheet title="Enregistrer la session" close={close}>
          <form
            className="save-form"
            onSubmit={(e) => {
              e.preventDefault();
              save(false);
            }}
          >
            <label>
              Nom de la session
              <input
                value={name}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
              />
            </label>
            <p>Toutes les sections et leur décalage commun seront enregistrés sur cet appareil.</p>
            <button className="primary full" disabled={!name.trim()}>
              <Icon name="save" />
              {draft.id ? "Mettre à jour" : "Enregistrer"}
            </button>
            {draft.id && (
              <button className="pill full" type="button" disabled={!name.trim()} onClick={() => save(true)}>
                Enregistrer une copie
              </button>
            )}
          </form>
        </Sheet>
      )}

      {view?.kind === "library" && (
        <Sheet title="Mes sessions" close={close}>
          <div className="library">
            <button className="primary full" onClick={() => load(blank())}>
              <Icon name="plus" />
              Nouvelle session
            </button>
            {!saved.length && <p>Vous n’avez pas encore enregistré de session sur cet appareil.</p>}
            {saved.map((p) => (
              <div key={p.id} className="lib-item">
                <button className="lib-entry" onClick={() => load(p)}>
                  <strong>{p.name}</strong>
                  <span>{p.sections.map((s) => s.name + " (" + s.chords.length + ")").join(" · ")}</span>
                </button>
                <span className="lib-shift">{signed(p.shift)}</span>
                <button
                  className="round"
                  aria-label={"Supprimer " + p.name}
                  onClick={() => {
                    if (!window.confirm("Supprimer « " + p.name + " » de cet appareil ?")) return;
                    store({
                      draft: draft.id === p.id ? { ...draft, id: null, name: "" } : draft,
                      saved: saved.filter((s) => s.id !== p.id),
                    });
                  }}
                >
                  <Icon name="remove" size={18} />
                </button>
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {view?.kind === "settings" && (
        <Sheet title="Réglages" close={close}>
          <Settings mic={mic} prefs={prefs} change={changePrefs} />
          <small className="build">
            KeyShift v{__APP_VERSION__} · {__BUILD_DATE__} · {__COMMIT__}
          </small>
        </Sheet>
      )}
    </main>
  );
}
