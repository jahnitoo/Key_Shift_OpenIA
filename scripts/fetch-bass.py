"""Prises de basse CC0 pour les essais facultatifs. Aucune requête au lancement de l’application."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

REVISION = "6e7d674cdb41be7a54dbccb15472401ad01099b9"
BASE = f"https://raw.githubusercontent.com/sfzinstruments/karoryfer.black-and-blue-basses/{REVISION}"
OUTPUT = Path("tests/recordings/bass")
NOTES = "c db d eb e f gb g ab a bb b".split()


def fetch(pair):
    model, midi = pair
    # Le numéro d’octave du nom de fichier est décalé de +1.
    pitch = NOTES[midi % 12] + str(midi // 12)
    url = f"{BASE}/Samples/{model}/reg/{model}_{pitch}_f_rr2.wav"
    dest = OUTPUT / f"{model}-{midi}.wav"
    if not dest.exists():
        wav = subprocess.check_output(["curl", "-fsSL", "--retry", "2", url])
        if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
            raise ValueError(url)
        dest.write_bytes(wav)


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True, parents=True)
    samples = [(model, m) for model, end in [("babyblue", 63), ("darkblack", 64)] for m in range(23, end + 1)]
    with ThreadPoolExecutor(max_workers=5) as pool:
        list(pool.map(fetch, samples))
    print(len(samples), "prises dans", OUTPUT)
