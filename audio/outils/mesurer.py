"""Mesure chaque fichier livré et l'écrit dans audio/mesures.json, que audio/tests vérifie sans rien décoder.

    python audio/outils/mesurer.py            ne mesure que ce qui a changé
    python audio/outils/mesurer.py --tout     remesure tout (deux minutes)

À lancer après voix.py, sons.py, souffles.py ou composer.py. Le test compare l'empreinte des fichiers : un son remplacé
sans être mesuré, trop fort, trop long ou dont la boucle ne se referme pas ne peut pas être publié.

    empreinte   début du SHA-256 du fichier
    s           durée du son décodé, en secondes
    lufs        sonie ; un son bref est répété jusqu'à trois secondes ; la voix est mesurée sans son inspiration
    crete       crête vraie, en dB
    format      fréquence, canaux
    couture     musique : ce qui sépare la fin du fichier de son début, là où la boucle se referme, en dB sous le son
    temps       musique rythmée : place de l'attaque la plus forte dans la seconde, en millisecondes (0 = sur le temps)
"""
import hashlib
import json
import os
import subprocess
import sys

import numpy as np
import pyloudnorm
from scipy.signal import butter, resample_poly, sosfilt

AUDIO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MESURES = os.path.join(AUDIO, "mesures.json")


def index(dossier):
    with open(os.path.join(AUDIO, dossier, "index.json"), encoding="utf-8") as f:
        i = json.load(f)
    return i if isinstance(i, list) else list(i.values())


def decoder(chemin):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=sample_rate,channels", "-of", "csv=p=0", chemin], capture_output=True, text=True, check=True)
    sr, canaux = map(int, r.stdout.strip().split(",")[:2])
    x = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", chemin, "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(x, np.float32).reshape(-1, canaux).astype(float), sr


def puissance(x):
    return 10 * np.log10((x ** 2).mean() + 1e-20)


def couture(x, sr, boucle):
    """La fin du fichier doit rejouer son début, à une boucle près."""
    n = round((boucle[1] - boucle[0]) * sr)
    debut, fin = x[: len(x) - n], x[n:]
    return puissance(debut - fin) - puissance(debut)


def temps(x, sr):
    h = sr // 100
    y = sosfilt(butter(2, [60, 4000], "band", fs=sr, output="sos"), x.mean(1))
    e = np.sqrt((y[: len(y) // h * h] ** 2).reshape(-1, h).mean(1))
    t = np.arange(1, len(e))
    k = int(np.argmax(np.bincount(np.round(t * h * 100 / sr).astype(int) % 100, np.maximum(0, np.diff(e)), 100)))
    return 10 * (k if k <= 50 else k - 100)


def mesurer(chemin, dossier, e):
    x, sr = decoder(chemin)
    parole = x[int(max(0, e.get("tete", 0) - 0.02) * sr):] if dossier == "voix" else x
    repete = np.tile(parole, (int(np.ceil(3 * sr / len(parole))), 1))
    m = {"s": round(len(x) / sr, 2), "lufs": round(float(pyloudnorm.Meter(sr).integrated_loudness(repete)), 1),
         "crete": round(float(20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=0)).max() + 1e-9)), 1), "format": [sr, x.shape[1]]}
    if dossier == "musique":
        m["couture"] = round(float(couture(x, sr, e["boucle"])), 1)
        if e.get("bloc") in ("corps", "elan"):
            m["temps"] = temps(x, sr)
    return m


def main():
    avant = {}
    if os.path.exists(MESURES) and "--tout" not in sys.argv:
        with open(MESURES, encoding="utf-8") as f:
            avant = json.load(f)
    mesures, neufs = {}, 0
    for dossier in ("voix", "sons", "souffles", "musique"):
        for e in index(dossier):
            for prise in [e, *e.get("autres", [])]:
                nom = f"{dossier}/{prise.get('f')}"
                if "f" not in prise or nom in mesures:
                    continue
                chemin = os.path.join(AUDIO, dossier, prise["f"])
                with open(chemin, "rb") as f:
                    empreinte = hashlib.sha256(f.read()).hexdigest()[:12]
                if avant.get(nom, {}).get("empreinte") != empreinte:
                    avant[nom], neufs = {"empreinte": empreinte, **mesurer(chemin, dossier, prise)}, neufs + 1
                mesures[nom] = avant[nom]
    with open(MESURES, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(mesures.items())) + "\n}\n")
    print(f"{len(mesures)} fichiers, {neufs} mesurés")
    for d in ("voix", "sons", "souffles", "musique"):
        l = [m for k, m in mesures.items() if k.startswith(d)]
        print(f"  {d:9s} sonie de {min(m['lufs'] for m in l)} à {max(m['lufs'] for m in l)}, crête jusqu'à {max(m['crete'] for m in l)}, {sum(m['s'] for m in l) / 60:.1f} min"
              + (f", couture jusqu'à {max(m['couture'] for m in l)} dB, temps {sorted({m['temps'] for m in l if 'temps' in m})} ms" if d == "musique" else ""))


if __name__ == "__main__":
    main()
