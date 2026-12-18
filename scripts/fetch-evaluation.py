"""Corpus externes facultatifs, CC BY 4.0. Voir les sources dans TECHNIQUE.md."""
import concurrent.futures
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

ACOUSTIC = "severyn-k/isolated-guitar-chords"
FENDER_REV = "873968c2499d528e57e9909001d4329917f3d677"
ELECTRIC = "ryangowe/guitar-chord-mix"
EGFX_REV = "4448053ced18e67a9f66bfab47ac2de3cc0b4521"
ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "tests/recordings")
HOST = "https://huggingface.co"


def sources():
    # Certains noms de fichiers contiennent des espaces ou des dièses.
    with urlopen(f"{HOST}/api/datasets/{ACOUSTIC}/revision/{FENDER_REV}", timeout=30) as response:
        files = json.load(response)["siblings"]
    for entry in files:
        name = entry["rfilename"]
        match = re.fullmatch(r"data/(Test|Train)/([A-G]#?m?)/[^/]*?([0-9]+)\.wav", name)
        if not match:
            continue
        split, chord, number = match.groups()
        if split == "Test":
            folder = "fender"
        elif int(number) in [3, 5, 9, 15, 17, 22]:
            folder = "reserve"
        elif int(number) in [4, 6, 8, 12, 13, 14, 18, 21, 23, 24]:
            folder = "validation"
        else:
            continue
        target = ROOT / folder / f"{split}_{chord}_{int(number)}.wav"
        yield target, f"{HOST}/datasets/{ACOUSTIC}/resolve/{FENDER_REV}/{quote(name)}"

    for tone in ["Clean", "RAT", "TubeScreamer"]:
        for string in [6, 5, 4]:
            for pos in range(12):
                fret = pos if string == 6 else pos + 2
                name = f"clips/egfxset/{tone}/Bridge_{string}-{fret}.wav"
                target = ROOT / "egt" / f"{tone}_{string}_{fret}.wav"
                yield target, f"{HOST}/datasets/{ELECTRIC}/resolve/{EGFX_REV}/{name}"


def download(item):
    path, url = item
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(3):
        try:
            with urlopen(url, timeout=30) as response:
                data = response.read()
            if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
                raise ValueError(f"WAV attendu pour {path}")
            path.write_bytes(data)
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2**attempt)


if __name__ == "__main__":
    clips = dict(sources())
    if len(clips) != 636:
        raise ValueError(f"636 extraits attendus, {len(clips)} trouvés")
    print(f"{len(clips)} fichiers audio dans {ROOT}")
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(download, clips.items()))
