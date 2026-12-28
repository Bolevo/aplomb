"""Respiration de l'exercice : inspirations et expirations discrètes, à la durée exacte de chaque phase.

    python souffles.py [dossier_wav]

Un souffle est un bruit de turbulence : on relève le timbre de vraies respirations (souffles/*.flac, domaine
public, voir LISEZMOI), et on en refait de neuves, à la durée voulue, sans leur bruit de fond ni leurs claquements.
L'inspiration monte puis se referme, comme le débit d'air mesuré au repos ; l'expiration part vite et s'éteint.
"""
import glob
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter1d

from atelier import SR, db, filtre
from sons import ecrire, niveau

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "..", "..", "souffles")
DUREES = [1, 1.5, 2, 3, 4, 5, 6]
VARIANTES = 4
SONIE = {"inspire": -39.0, "expire": -38.5}      # LUFS : vingt décibels sous la voix, comme dans une pièce calme
F = 2048
INSTANTS = 10


def timbre(chemin):
    """Résonances du souffle (dB par fréquence), relevées en dix instants. On lisse assez pour effacer le hasard du
    bruit, pas plus : ce sont les résonances de la bouche qui distinguent une respiration du vent ou de la mer."""
    x, sr = sf.read(chemin)
    assert sr == SR
    x = np.pad(x, F // 4)
    w = np.hanning(F)
    S = np.array([np.abs(np.fft.rfft(x[i: i + F] * w)) ** 2 for i in range(0, len(x) - F, F // 8)])
    S = gaussian_filter1d(S, 55 / (SR / F), axis=1)
    S = gaussian_filter1d(S, max(1.0, len(S) / 14), axis=0)
    d = 10 * np.log10(S[(np.linspace(0.06, 0.94, INSTANTS) * (len(S) - 1)).astype(int)] + 1e-12)
    fr = np.fft.rfftfreq(F, 1 / SR)
    fond = np.percentile(d[:, fr > 14000], 50)           # le souffle du micro ne compte pas
    d = np.maximum(d, fond)
    return d - d[:, (fr > 300) & (fr < 6000)].max(1, keepdims=True)


def debit(sens, u):
    """Débit d'air, de 0 à 1, pour u de 0 à 1."""
    if sens == "inspire":
        monte, tient, ferme = 0.38, 0.75 + 0.25 * np.clip(u / 0.7, 0, 1), 0.16
    else:
        monte, tient, ferme = 0.12, 1 - 0.62 * np.clip((u - 0.25) / 0.75, 0, 1) ** 1.3, 0.3
    lisse = lambda v: 0.5 - 0.5 * np.cos(np.pi * np.clip(v, 0, 1))
    return lisse(u / monte) * tient * lisse((1 - u) / ferme)


def souffle(sens, duree, graine, timbres):
    """Bruit blanc sculpté, image par image, par les résonances d'une vraie respiration étirée à la durée voulue."""
    h = np.random.default_rng(graine)
    n, saut = int(duree * SR), F // 8
    T = timbres[graine % len(timbres)]
    plein = duree * h.uniform(0.84, 0.91)               # un léger vide avant le souffle suivant
    fr = np.fft.rfftfreq(F, 1 / SR)
    accord = 2 ** h.uniform(-0.05, 0.05)                # résonances un peu déplacées d'un souffle à l'autre
    w = np.hanning(F + 1)[:-1]
    bruit, y = h.standard_normal(n + 2 * F), np.zeros(n + 2 * F)
    nb = (n + F) // saut
    grain = np.interp(np.arange(nb), *(lambda k: (np.linspace(0, nb, k), h.normal(0, 1.1, k)))(max(4, int(duree * 7))))
    for i in range(nb):
        u = np.clip((i * saut - F / 2) / (plein * SR), 0, 1)
        q = debit(sens, u)
        p = u * (INSTANTS - 1.001)
        g = T[int(p)] * (1 - p % 1) + T[int(p) + 1] * (p % 1)
        d = np.interp(fr * accord, fr, g) - 5 * (1 - q) * np.clip(np.log2(np.maximum(fr, 30) / 1200), 0, 3)
        X = np.fft.rfft(bruit[i * saut: i * saut + F] * w) * db(d + grain[i]) * q
        y[i * saut: i * saut + F] += np.fft.irfft(X, F) * w
    y = filtre(filtre(y[F // 2: F // 2 + n], 260, "high"), 7500, "low", 1)
    y[-int(0.02 * SR):] *= np.linspace(1, 0, int(0.02 * SR))
    return y


if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    for f in glob.glob(os.path.join(SORTIE, "*.mp3")):
        os.remove(f)
    index = []
    for sens in ("inspire", "expire"):
        timbres = [timbre(f) for f in sorted(glob.glob(os.path.join(ICI, "souffles", sens + "-*.flac")))]
        for duree in DUREES:
            for v in range(VARIANTES):
                y = souffle(sens, duree, 100 * int(duree * 2) + v, timbres)
                y = np.stack([y, y])
                # la même force à toutes les durées : plus doux, un souffle lent disparaissait sous la musique
                y *= db(SONIE[sens] - niveau(y))
                nom = f"{sens}-{str(duree).replace('.', '_')}-{v + 1}"
                ecrire(y[:1], os.path.join(SORTIE, nom + ".mp3"), "56k")
                if len(sys.argv) > 1:
                    sf.write(os.path.join(sys.argv[1], nom + ".wav"), y[0], SR)
                index.append({"sens": sens, "s": duree, "f": nom + ".mp3"})
    with open(os.path.join(SORTIE, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=0)
    print(len(index), "souffles,", sum(os.path.getsize(f) for f in glob.glob(os.path.join(SORTIE, "*.mp3"))) // 1024, "ko")
