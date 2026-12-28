"""Équilibre d'une séance enregistrée par enregistrer.mjs : chaque chose s'entend-elle, et à sa place ?

    python audio/outils/seance/mesurer.py DOSSIER

Pour chaque famille de sons : son niveau, son écart avec la musique du moment, et combien il en « ressort », c'est-à-dire
son avance sur la musique dans les bandes de l'oreille (ERB) où il est le plus à découvert. Au-dessous de 0 dB un son
est couvert ; vers 10 il s'entend sans s'imposer ; au-delà de 20 il ne se manque pas. La seconde colonne rejoue la
mesure sur un haut-parleur de téléphone (rien sous 350 Hz) dans une pièce calme.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
from scipy.signal import lfilter

SR = 44100
N = int(0.15 * SR)
FAMILLES = ["depart", "compte", "debut", "fin", "change", "cote", "phase-a", "phase-b", "inspire", "expire"]
# réglé pour rester en dessous sans disparaître ; sous ces valeurs (médiane), le son est à revoir
ATTENDU = {"depart": 20, "compte": 20, "debut": 20, "fin": 20, "change": 8, "cote": 8, "phase-a": 8, "phase-b": 8, "inspire": 5, "expire": 5, "voix": 15}

centres = [150.0]
while centres[-1] < 9500:
    centres.append(centres[-1] + 24.7 * (4.37 * centres[-1] / 1000 + 1))
C = np.array(centres)
LARGEUR = 24.7 * (4.37 * C / 1000 + 1)
FR = np.fft.rfftfreq(N, 1 / SR)
BANDES = np.array([(FR >= c - b / 2) & (FR < c + b / 2) for c, b in zip(C, LARGEUR)], float).T
TELEPHONE = 1 / (1 + (350 / C) ** 8)


def lire(chemin):
    x = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", chemin, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(x, np.float32).reshape(-1, 2)


def pondere(x):
    """Pondération K et puissance par cinquantième de seconde (BS.1770)."""
    y = lfilter([1.5308412300498355, -2.6509799951536985, 1.1690790799210682], [1, -1.6636551132560204, 0.7125954280732254], x, axis=0)
    y = lfilter([1, -2, 1], [1, -1.9891696736297957, 0.9891990357870394], y, axis=0)
    h = SR // 50
    n = len(y) // h
    return (y[: n * h] ** 2).reshape(n, h, 2).mean(1).sum(1)


sonie = lambda p: -0.691 + 10 * np.log10(np.mean(p) + 1e-12)


def integree(p):
    b = np.convolve(p, np.ones(20) / 20, "valid")[::5]
    b = b[b > 10 ** ((-70 + 0.691) / 10)]
    return sonie(b[b > b.mean() / 10])


def bandes(z):
    return (np.abs(np.fft.rfft(z * np.hanning(N)[:, None], axis=0)) ** 2).sum(1) @ BANDES + 1e-12


def main(dossier):
    with open(os.path.join(dossier, "lances.json"), encoding="utf-8") as f:
        j = json.load(f)
    pistes = {p: lire(os.path.join(dossier, p + ".webm")) for p in ("voix", "sons", "musique", "sortie")}
    P = {p: pondere(x) for p, x in pistes.items()}
    debut = dict(zip(pistes, j["debut"]))
    print("sonie :", "  ".join(f"{p} {integree(v):.1f}" for p, v in P.items()), "LUFS ; crête", f"{20 * np.log10(np.abs(pistes['sortie']).max()):.1f} dB")
    print("musique par tranche de 30 s :", " ".join(f"{sonie(P['musique'][i: i + 1500]):.0f}" for i in range(0, len(P["musique"]) - 750, 1500)))
    dits = [e for e in j["lances"] if not re.match("|".join(f"{f}-" for f in FAMILLES if "phase" not in f) + "|phase-|(ins|ex)pire-[0-9]", e["f"])]
    extrait = lambda p, t: pistes[p][max(0, int((t - debut[p]) * SR)):]
    fort = np.median([10 * np.log10((bandes(extrait("voix", e["t"] + 0.8)[:N]) * TELEPHONE).sum()) for e in dits if e["s"] > 2])
    piece = LARGEUR / C / (LARGEUR / C).sum() * 10 ** ((fort - 28) / 10)      # une pièce calme, 28 dB sous la voix

    mesures = {}
    for e in j["lances"]:
        dit = e in dits
        fam = "voix" if dit else next(f for f in FAMILLES if e["f"].startswith(f))
        canal = "voix" if fam in ("voix", "inspire", "expire") else "sons"
        z = extrait(canal, e["t"])[: int(min(e["s"] - e["depuis"], 6 if canal == "voix" else 1.5) * SR)]
        if len(z) < N:
            continue
        i = max(range(0, len(z) - N + 1, N // 3), key=lambda i: float((z[i: i + N] ** 2).sum()))
        son, fond = bandes(z[i: i + N]), bandes(extrait("musique", e["t"])[i: i + N])
        ici = lambda p: P[p][int((e["t"] - debut[p]) * 50):][: max(1, len(z) // (SR // 50))]
        ressort = lambda s, f: np.sort(np.where(s > s.max() * 10 ** -3.5, 10 * np.log10(s / f), -99))[-3:].mean()
        mesures.setdefault(fam, []).append((sonie(ici(canal)), sonie(ici(canal)) - sonie(ici("musique")), ressort(son, fond), ressort(son * TELEPHONE, fond * TELEPHONE + piece), e["f"]))
    print(f"\n{'':9s}{'n':>4s}  {'niveau':>7s}  {'- musique':>9s}   ressort (pires 5 % / médiane)   au téléphone")
    faibles = []
    for f in ["voix"] + FAMILLES:
        if f not in mesures:
            continue
        a = np.array([m[:4] for m in mesures[f]])
        q5, q50 = np.percentile(a, [5, 50], axis=0)
        bas = q50[3] < ATTENDU[f]
        if bas:
            faibles.append(f)
        print(f"{f:9s}{len(a):4d}  {q50[0]:7.1f}  {q50[1]:9.1f}   {q5[2]:6.1f} / {q50[2]:5.1f}{'':17s}{q5[3]:6.1f} / {q50[3]:5.1f}{'   à revoir' if bas else ''}")
    print("\nphrases les moins dégagées :", ", ".join(f"{m[4].rsplit('-', 2)[0]} ({m[1]:.0f} dB)" for m in sorted(mesures["voix"], key=lambda m: m[1])[:5]))
    return 1 if faibles else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
