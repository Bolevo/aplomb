"""Signaux de séance. Tous accordés sur si et fa dièse, notes communes aux trois ambiances :
ils tombent juste sur n'importe quelle musique de l'app. L'instant utile est à t = 0.

    python sons.py [--seulement phase-a phase-b] [--wav dossier]
"""
import argparse
import json
import os
import subprocess
import tempfile

import numpy as np
import pyloudnorm
import soundfile as sf

from atelier import SR, Bande, Instrument, bol, clochette, db, fondus, goutte, salle

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "..", "..", "sons")

carillon = lambda n: Instrument("Idiophones/Struck Idiophones/Hand Chimes/*.wav").note(n, 4)
piece = salle(2.2, 0.9, 0.012)


def scene(duree, *coups, part=0.25):
    b = Bande(duree + 6)
    for x, t, g, p in coups:
        b.poser(x, t, g, p, part)
    y = b.rendre(piece, grave=110, douceur=6500)[:, : int(duree * SR)]
    return fondus(y, 0.0, min(2.5, duree * 0.45))


def compte(note, duree=0.85):
    """Le décompte ne doit ressembler à aucun instrument de la musique : métal clair, sans réverbération ou presque,
    au centre, et plus haut que les mélodies. L'oreille le range alors à part, même joué doucement."""
    return scene(duree, (clochette(note), 0, 0, 0), part=0.05)


SONS = {
    # Un seul bol, grave, qu'on laisse vivre : la séance commence.
    "debut": (lambda: scene(9.0, (bol("B3", 14, 0.45, 1, tiers=5.33), 0, 0, 0), (bol("F#4", 12, 0.25, 2, tiers=5.33), 0.02, -13, 0.3)), -20),
    # Deux bols qui descendent vers la tonique, puis le grave seul : c'est fini.
    "fin": (lambda: scene(12.0, (bol("F#4", 12, 0.35, 3, tiers=5.33), 0, -2, -0.25), (bol("B3", 16, 0.4, 1, tiers=5.33), 2.6, 0, 0.15),
                          (bol("B2", 16, 0.5, 4, tiers=5.33), 5.2, -3, 0)), -20),
    # Quarte montante, claire : exercice suivant.
    "change": (lambda: scene(3.2, (carillon("F#4"), 0, 0, -0.15), (carillon("B4"), 0.34, -1, 0.15)), -21),
    # Deux fois la même note, d'une oreille à l'autre : on change de côté.
    "cote": (lambda: scene(2.4, (bol("F#5", 4, 0.3, 8, tiers=5.33), 0, 0, -0.7), (bol("F#5", 4, 0.3, 8, tiers=5.33), 0.45, 0, 0.7)), -21),
    # Les deux temps d'un mouvement : bois rond, la voix du bas répond à celle du haut.
    # Le second, plus grave, est dans la zone la plus pleine de la musique : un peu plus fort pour s'entendre autant.
    "phase-a": (lambda: scene(0.7, (goutte("F#5", 0.55, 0.3), 0, 0, 0), part=0.14), -24.5),
    "phase-b": (lambda: scene(0.7, (goutte("B4", 0.65, 0.42), 0, 0, 0), part=0.14), -23.5),
    # Repère bref, pour ce qui n'a pas de son à lui.
    "tic": (lambda: compte("B5", 0.5), -23),
    # Trois secondes avant l'effort : trois clochettes qui montent.
    "depart-3": (lambda: compte("F#5"), -22),
    "depart-2": (lambda: compte("B5"), -22),
    "depart-1": (lambda: compte("F#6"), -22),
    # Cinq dernières secondes : elles redescendent deux par deux, et « change » ou « fin » répond plus bas.
    "compte-5": (lambda: compte("F#6"), -22),
    "compte-4": (lambda: compte("F#6"), -22),
    "compte-3": (lambda: compte("B5"), -22),
    "compte-2": (lambda: compte("B5"), -22),
    "compte-1": (lambda: compte("F#5"), -22),
}


def niveau(y):
    """Sonie intégrée ; pour les sons courts, mesurée sur le son répété."""
    r = int(np.ceil(3 * SR / y.shape[1]))
    return pyloudnorm.Meter(SR).integrated_loudness(np.tile(y, r).T)


def ecrire(y, chemin, debit):
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        sf.write(f.name, y.T, SR, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f.name, "-map_metadata", "-1", "-c:a", "libmp3lame",
                        "-b:a", debit, chemin], check=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--seulement", nargs="*")
    a.add_argument("--wav")
    o = a.parse_args()
    os.makedirs(SORTIE, exist_ok=True)
    chemin, index = os.path.join(SORTIE, "index.json"), {}
    if o.seulement:
        with open(chemin, encoding="utf-8") as f:
            index = json.load(f)
    for nom, (fabrique, cible) in SONS.items():
        if o.seulement and nom not in o.seulement:
            continue
        y = fabrique()
        y = y * db(cible - niveau(y))
        y *= min(1, db(-2) / np.abs(y).max())
        ecrire(y, os.path.join(SORTIE, nom + ".mp3"), "128k")
        if o.wav:
            sf.write(os.path.join(o.wav, nom + ".wav"), y.T, SR)
        index[nom] = {"s": round(y.shape[1] / SR, 2), "f": nom + ".mp3"}
        print(f"{nom:8s} {index[nom]['s']:5.2f} s  {niveau(y):6.1f} LUFS  crête {20*np.log10(np.abs(y).max()):5.1f} dB")
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
