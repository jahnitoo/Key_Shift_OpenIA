import { GATE_MAX, GATE_MIN, tuningFor, type Prefs } from "../lib/prefs";
import type { Microphone } from "../audio/useMicrophone";
import { SafeSlider } from "./SafeSlider";

const status = (v: boolean | null) => (v === null ? "inconnu" : v ? "actif" : "coupé");

interface Props {
  mic: Microphone;
  prefs: Prefs;
  change: (patch: Partial<Prefs>) => void;
}

export function Settings({ mic, prefs, change }: Props) {
  const { settings, inputs } = mic;
  const bass = prefs.instrument === "bass";
  const tuning = tuningFor(prefs);
  function setTuning(value: 0 | -1) {
    setSource(bass ? { bassTuning: value } : { tuning: value });
  }
  const setSource = (patch: Partial<Prefs>) => {
    mic.stop();
    mic.clear();
    change(patch);
  };
  return (
    <div className="settings">
      <div className="setting">
        <h3>Accordage de la {bass ? "basse" : "guitare"}</h3>
        <div className="seg">
          <button aria-pressed={!tuning} onClick={() => setTuning(0)}>
            Standard
          </button>
          <button aria-pressed={!!tuning} onClick={() => setTuning(-1)}>
            Un demi-ton plus bas
          </button>
        </div>
        <p>
          En accordage Eb, un Eb entendu devient un E. Chaque instrument garde son réglage. Réactivez le micro après un
          changement.
        </p>
      </div>
      <div className="setting">
        <h3>Micro</h3>
        {inputs.length > 1 && (
          <select
            aria-label="Entrée audio"
            value={prefs.deviceId}
            onChange={(e) => setSource({ deviceId: e.target.value })}
          >
            <option value="">Micro par défaut</option>
            {inputs.map((input, i) => (
              <option key={i} value={input.deviceId}>
                {input.label || "Entrée " + (i + 1)}
              </option>
            ))}
          </select>
        )}
        {settings ? (
          <p>
            {settings.label || "Micro par défaut"} {settings.sampleRate && " · " + settings.sampleRate + " Hz"}
            <br />
            Écho {status(settings.echoCancellation)}, filtre de bruit {status(settings.noiseSuppression)}, gain
            automatique {status(settings.autoGainControl)}.
          </p>
        ) : (
          <p>Activez le micro pour vérifier les réglages du navigateur. Le son reste sur cet appareil.</p>
        )}
      </div>
      <div className="setting">
        <h3>
          Seuil d’écoute <span>{prefs.gateDb} dB</span>
        </h3>
        <SafeSlider
          min={GATE_MIN}
          max={GATE_MAX}
          step={1}
          value={prefs.gateDb}
          onChange={(gateDb) => change({ gateDb })}
          ariaLabel="Seuil d’écoute"
          valueText={prefs.gateDb + " dB"}
        />
        <p>
          Montez le seuil si le bruit déclenche l’écoute, baissez-le si le signal est trop faible. Le trait ambre du
          vumètre indique le seuil.
        </p>
      </div>
      <div className="setting">
        <label className="check">
          <input type="checkbox" checked={prefs.keepAwake} onChange={(e) => change({ keepAwake: e.target.checked })} />
          Garder l’écran allumé pendant l’écoute
        </label>
        <p>
          {mic.wake === "on"
            ? "Maintien actif"
            : mic.wake === "unsupported"
              ? "Indisponible sur ce navigateur"
              : "Maintien inactif"}
        </p>
      </div>
      <div className="setting">
        <h3>Pour une bonne prise</h3>
        {prefs.instrument === "bass" ? (
          <p>
            Jouez une note à la fois et étouffez les autres cordes. Laissez sonner environ une demi-seconde. Si le micro
            capte mal le grave, rapprochez-le du haut-parleur de l’ampli à volume modéré. Le chiffre de la note indique
            son octave, par exemple E1 pour le Mi grave.
          </p>
        ) : (
          <p>
            Posez le téléphone près de la guitare. Grattez un seul accord et laissez-le sonner une seconde. Sur un Ré
            ouvert, la corde aiguë distingue D (majeur) de Dm (mineur). Si la tierce ne sonne pas, KeyShift peut
            proposer D5 (power chord). Vous pouvez changer le type avant de valider.
          </p>
        )}
        <p>Pour transposer, faites glisser la pastille vers la gauche pour monter ou vers la droite pour descendre.</p>
      </div>
    </div>
  );
}
