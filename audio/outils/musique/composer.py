"""Musique de séance : trois ambiances, et pour chacune quatre plages (éveil, corps, élan, retour).

    python composer.py [--seulement source-corps] [--wav dossier]

Règles communes, choisies pour l'usage :
- un temps = une seconde, calé sur le début du fichier : les signaux de l'app tombent dessus ;
- dans une ambiance, une seule gamme sans demi-ton : on passe d'une plage à l'autre n'importe quand ;
- chaque plage est circulaire ; le fichier ajoute QUEUE secondes, copie exacte de son début ;
- l'essentiel est au-dessus de 200 Hz, pour rester audible sur un téléphone ;
- le retour est deux fois plus long que les autres : une séance calme y passe jusqu'à vingt minutes. Sa seconde
  moitié change d'instruments et de mélodies, jamais d'atmosphère.
"""
import argparse
import json
import os
import zlib

import numpy as np
import pyloudnorm
import soundfile as sf

from atelier import (SR, Bande, Instrument, bol, choeur, db, filtre, fondus, goutte, midi, nappe, salle, souffle_flute)
from sons import ecrire

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "..", "..", "musique")
SECTION = 16      # secondes par accord, soit quatre mesures de quatre temps
QUEUE = 6
CIBLE = -26.0     # LUFS
DEBIT = "96k"

_i = {}


def ins(nom):
    """Instruments, chargés à la demande."""
    S = "Idiophones/Struck Idiophones/"
    R = "Aerophones/Edge-blown Aerophones/"
    if nom not in _i:
        _i[nom] = {
            "cithare": lambda: Instrument("Chordophones/Zithers/Dan Tranh/Normal/*_mf_1.wav", 12, note=r"^([A-Ga-g]#?)(\d)_"),
            "psalterion": lambda: Instrument("Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow/*.wav"),
            "vibraphone": lambda: Instrument(S + "Vibraphone/Soft Mallets/*_v2_*.wav"),
            "archet": lambda: Instrument(S + "Vibraphone/Bowed/*.wav"),
            "verres": lambda: Instrument("Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/*.wav"),
            "flute-basse": lambda: Instrument(R + "Baroque Bass Recorder/SusVib/*.wav"),
            "flute-tenor": lambda: Instrument(R + "Baroque Tenor Recorder/Sustain/*.wav"),
            "marimba": lambda: Instrument(S + "Marimba/*_med_01.wav"),
            "harpe": lambda: Instrument("Chordophones/Composite Chordophones/Concert Harp/*_mf*.wav", 0),
            "mbira": lambda: Instrument("Idiophones/Plucked Idiophones/Kalimba, Kenya/*.wav"),
        }[nom]()
    return _i[nom]


_t = {}


def frappe(chemin, coupe=1500):
    """Percussion jouée telle quelle, adoucie."""
    if chemin not in _t:
        x, sr = sf.read(os.path.join(os.environ.get("VCSL", os.path.expanduser("~/sgossner/vcsl")), chemin), always_2d=True)
        assert sr == SR
        x = x.T / np.abs(x).max()
        a = np.abs(x).max(0)
        x = x[:, max(0, int(np.argmax(a > 0.04)) - 60):]
        _t[chemin] = fondus(filtre(x, coupe, "low", 1), 0.002, 0.3)
    return _t[chemin]


# Sonie de chaque famille quand elle joue, par rapport aux nappes (dB). Une plage peut s'en écarter.
EQUILIBRE = {"nappe": -1, "flute": 0, "cithare": 1, "koto": 1, "lames": 0, "bol": -3, "bourdon": -5,
             "ostinato": -3, "tambour": -7, "bois": -10, "vague": -11, "choeur": -7, "basse": -6, "grain": -17}

TAMBOUR = "Membranophones/Struck Membranophones/Frame Drum/"
MAIN = "Membranophones/Struck Membranophones/Darbuka/Darbuka_"
GRAIN = "Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerLowFaster_"


class Piece:
    def __init__(self, nom, duree, **ecarts):
        self.nom, self.duree, self.equilibre = nom, duree, {**EQUILIBRE, **ecarts}
        self.h = np.random.default_rng(zlib.crc32(nom.encode()))
        self.b = {}

    def poser(self, famille, x, t, gain=0, pan=0, salle=0.35):
        self.b.setdefault(famille, Bande(self.duree)).poser(x, t, gain, pan, salle)

    # -- gestes ------------------------------------------------------------------------------

    def accord(self, s, notes, source, gain=0, monte=5.0, descend=7.0, part=1.0):
        """Une nappe par note, étalée en stéréo, plus légère dans l'aigu. « doux » : flûte en bas, vibraphone en haut.
        s : section, éventuellement fractionnaire (2.5 = au milieu de la section 2) ; part : fraction de section tenue."""
        for k, n in enumerate(notes):
            nom = source if source != "doux" else "flute-basse" if midi(n) < 62 else "vibraphone"
            x = nappe(ins(nom), n, SECTION * part + descend, monte, descend, graine=int(2 * s) % 3)
            grave = 3.0 if midi(n) < 55 else 0
            self.poser("nappe", x, s * SECTION - 1.5 + 0.7 * k, gain + grave - 0.16 * max(0, midi(n) - 60),
                       (-1) ** k * min(0.6, 0.14 * k), 0.5)

    def phrase(self, famille, instrument, s, notes, gain=0, pan=0, salle=0.4, tenue=None, echo=-9):
        """notes : (temps, note, nuance). Un léger flottement, jamais plus de 25 ms. L'écho retombe un temps et demi
        plus tard, de l'autre côté, de plus en plus sourd : les notes se répondent."""
        for t, n, g in notes:
            x = ins(instrument).note(n, tenue, 0.002, 0.8)
            t0, g0 = s * SECTION + t + self.h.uniform(0, 0.025), gain + g + self.h.uniform(-1.2, 0.6)
            self.poser(famille, x, t0, g0, pan, salle)
            for k in (1, 2) if echo else ():
                self.poser(famille, filtre(x, 2400 / k, "low", 1), t0 + 1.5 * k, g0 + echo * k, pan * (-1.6) ** k, salle + 0.2)

    def choeur(self, s, notes, gain=0, voyelle="ou", part=1.0, monte=5.0, descend=6.0):
        """Fredonnement lointain, sous les nappes."""
        for k, n in enumerate(notes):
            x = fondus(choeur(n, SECTION * part + descend, voyelle, graine=int(2 * s) % 3), monte, descend)
            self.poser("choeur", x, s * SECTION - 1 + 0.5 * k, gain - 0.15 * max(0, midi(n) - 59), (-1) ** k * 0.25 * k, 0.8)

    def basse(self, s, motif, gain=0, part=1.0, instrument="harpe"):
        """motif : (temps dans la mesure, note, nuance). Donne le pas à l'harmonie."""
        for m in range(int(SECTION * part) // 4):
            for t, n, g in motif:
                x = ins(instrument).note(n, 3.2, 0.004, 1.2)
                self.poser("basse", x, s * SECTION + 4 * m + t + self.h.uniform(0, 0.015), gain + g + self.h.uniform(-1, 0.5), 0, 0.2)

    def grain(self, s, gain=0, double=False):
        """Un froissement de graines sur les demi-temps, à peine là : c'est lui qui fait avancer."""
        for k in range(SECTION * (4 if double else 2)):
            t = k * (0.25 if double else 0.5)
            x = frappe(GRAIN + ("Down" if k % 2 == 0 else "Up") + f"_rr{1 + int(self.h.integers(2))}.wav", 5000)
            fort = 0 if t % 1 == 0.5 else -4 if t % 1 == 0 else -7        # l'accent est sur le contretemps
            self.poser("grain", x, s * SECTION + t + self.h.uniform(0, 0.008), gain + fort + self.h.uniform(-2, 0), 0.35, 0.15)

    def nuances(self, valeurs):
        """Un niveau en dB par section, rejoint en douceur : la plage respire au lieu de rester plate."""
        self.relief = valeurs

    def flute(self, instrument, s, notes, gain=0, pan=0.0, salle=0.75):
        """notes : (temps, note, durée). Attaque prise par en dessous, vibrato qui vient tard, souffle."""
        for t, n, d in notes:
            v, prise = self.h.uniform(4.3, 5.0), self.h.uniform(0.35, 0.9)

            def glisse(u, d=d):
                fin = -0.5 * np.clip((u - d + 0.35) / 0.35, 0, 1) ** 2
                return -prise * np.exp(-u / 0.075) + 0.13 * np.clip((u - 0.9) / 1.6, 0, 1) * np.sin(2 * np.pi * v * u) + fin

            x = ins(instrument).note(n, d, 0.09, min(0.7, d * 0.4), glisse)
            x = filtre(x / np.sqrt((x ** 2).mean()) * 0.2, 2600, "low", 1)
            env = np.sqrt(np.clip(filtre(np.abs(x).mean(0), 6, "low", 1), 0, None))
            x = x + souffle_flute(x.shape[1], int(self.h.integers(1e6))) * env * 0.045
            self.poser("flute", x, s * SECTION + t + self.h.uniform(-0.03, 0.05), gain, pan, salle)

    def tambour(self, s, motif, gain=0):
        """motif : (temps dans la mesure, son, nuance), répété sur les quatre mesures."""
        for m in range(SECTION // 4):
            for t, son, g in motif:
                self.poser("tambour", frappe(son), s * SECTION + 4 * m + t, gain + g + self.h.uniform(-1.5, 0.5), 0.05, 0.22)

    def ostinato(self, s, instrument, pas, gain=0, pan=0.25, bascule=(), part=1.0):
        """pas : huit croches par mesure (note ou None) ; `bascule` : mesures où l'on respire."""
        for m in range(int(SECTION * part) // 4):
            if m in bascule:
                continue
            for k, n in enumerate(pas):
                if n is None:
                    continue
                x = ins(instrument).note(n, 2.6, 0.003, 1.0)
                accent = 0 if k == 0 else -2.5 if k % 2 == 0 else -4.5
                self.poser("ostinato", x, s * SECTION + 4 * m + k * 0.5 + self.h.uniform(0, 0.012),
                           gain + accent + self.h.uniform(-1.5, 0.5), pan * (-1) ** k, 0.3)

    def goutte_a_goutte(self, s, instrument, notes, gain=0, pan=0.3):
        """Arpège très lent : une note tous les deux temps, sans accent."""
        for k in range(SECTION // 2):
            x = ins(instrument).note(notes[k % len(notes)], 5, 0.003, 2)
            self.poser("ostinato", x, s * SECTION + 2 * k + self.h.uniform(0, 0.03), gain + self.h.uniform(-3, 0), pan, 0.5)

    def bol(self, t, n, gain=0, pan=0, dur=0.3):
        self.poser("bol", bol(n, 20, dur, midi(n), tiers=5.33 if self.nom.startswith("temple") else 5.04), t, gain, pan, 0.45)

    def vagues(self, periode, gain=0):
        """Ressac : bruit rose qui s'ouvre puis se retire. Le nombre de vagues tombe juste dans la plage."""
        nb = round(self.duree / periode)
        p = self.duree / nb
        for i in range(nb):
            m = int(p * 1.5 * SR)
            u = np.arange(m) / m
            S = np.fft.rfft(self.h.standard_normal((2, m)), axis=1)
            f = np.fft.rfftfreq(m, 1 / SR) + 1
            x = np.fft.irfft(S / np.sqrt(f), m, axis=1)
            clair, sombre = filtre(x, [500, 3800], "band", 1), filtre(x, [160, 700], "band", 1)
            monte = np.clip(u / 0.38, 0, 1)
            env = np.where(u < 0.38, np.sin(monte * np.pi / 2) ** 3, np.cos(np.clip((u - 0.38) / 0.62, 0, 1) * np.pi / 2) ** 2)
            x = (sombre + clair * env) * env
            self.poser("vague", x / np.abs(x).max(), i * p + self.h.uniform(-0.5, 0.5), gain + self.h.uniform(-2, 0.5),
                       self.h.uniform(-0.35, 0.35), 0.15)

    def trame(self, table, suite, force, pas, basse, ostinato, nappe=-16, choeur=-14, bas=-12, haut=None):
        """L'ossature d'une plage qui avance. suite : accords de chaque section (un, ou deux de huit secondes) ;
        force : 1 dépouillé, 2 en marche, 3 plein. basse : fonction(accord) -> motif."""
        for s, (accords, f) in enumerate(zip(suite, force)):
            part = 1 / len(accords)
            for j, a in enumerate(accords):
                t, notes = s + j * part, table[a]
                self.accord(t, notes, "doux", nappe, 5 if part == 1 else 3, 7 if part == 1 else 4.5, part)
                if f >= 2:
                    self.basse(t, basse(notes, f), bas, part)
                    self.ostinato(t, ostinato, pas[a], -14 if f == 3 else -17, bascule=() if f == 3 or part < 1 else (3,), part=part)
                if f == 3:
                    self.choeur(t, [n for n in notes if 57 <= midi(n) <= 67][:2], choeur, "o", part, 3, 5)
                    if haut:                # une seconde voix, entre les croches de la première
                        self.ostinato(t, haut, [None, notes[-1], None, None, None, notes[-2], None, None], -18, 0.45, part=part)
            if f >= 2:
                self.grain(s, 0 if f == 3 else -3)
        self.nuances([(1.5, 0.0, 0.0)[f - 1] for f in force])      # le relief vient des instruments ; le début, nu, ne doit pas s'effacer

    # -- sortie ------------------------------------------------------------------------------

    def rendre(self, detail=False):
        self.n_blocs = int(self.duree * 2)
        ir = salle(3.8, 1.3)
        metre = pyloudnorm.Meter(SR)
        y = 0
        for f, b in self.b.items():
            z = b.rendre(ir)
            z *= db(-24 + self.equilibre[f] - metre.integrated_loudness(z.T))
            if detail:
                a = np.abs(z).max(0)[: self.n_blocs * SR // 2].reshape(self.n_blocs, -1).max(1)
                print(f"    {f:9s} joue {100 * np.mean(a > a.max() * 0.1):3.0f} % du temps, crête {20 * np.log10(a.max()):6.1f} dB")
            if detail and os.environ.get("PISTES"):
                sf.write(os.path.join(os.environ["PISTES"], f"{self.nom}-{f}.wav"), z.T, SR)
            y = y + z
        if getattr(self, "relief", None):
            n = len(self.relief)
            u = (np.arange(y.shape[1]) / (SECTION * SR) - 0.5) % n
            i, v = u.astype(int), np.array(self.relief, dtype=float)
            y = y * db(v[i] + (v[(i + 1) % n] - v[i]) * (0.5 - 0.5 * np.cos(np.pi * np.clip((u - i) * 2 - 0.5, 0, 1))))
        # le bruit de fond des nappes et la voix se disputent 1 à 3 kHz : on y creuse un peu la musique
        S = np.fft.rfft(y, axis=1)
        fr = np.fft.rfftfreq(y.shape[1], 1 / SR) + 1e-9
        S *= db(-2.5 * np.exp(-(np.log2(fr / 1900) / 0.8) ** 2))
        y = np.fft.irfft(S, y.shape[1], axis=1)
        y *= db(CIBLE - metre.integrated_loudness(y.T))
        return y


# =================================================================================================
# « Source » : si majeur pentatonique (si do# ré# fa# sol#). Cithare vietnamienne, flûte basse, bols.
# =================================================================================================

SOURCE = {
    "I": ["B2", "F#3", "D#4", "F#4", "B4"],
    "VI": ["G#2", "D#3", "B3", "D#4", "F#4"],
    "IV": ["E3", "B3", "G#4", "B4", "D#5"],
    "V": ["F#2", "C#3", "F#3", "C#4", "G#4"],
    "II": ["C#3", "G#3", "B3", "D#4", "F#4"],
}
CITHARE = [
    [(0, "F#4", 0), (1.5, "B4", -1), (2, "C#5", 0), (4, "G#4", -1), (7, "F#4", -3)],
    [(1, "C#5", 0), (2, "B4", -1), (3, "G#4", -1), (3.5, "B4", -3), (6, "F#4", -1)],
    [(0, "D#4", -1), (1, "F#4", -1), (2, "G#4", 0), (3, "C#5", 0), (5, "B4", -2), (8, "G#4", -3)],
    [(0, "F#4", -5), (0.11, "G#4", -4), (0.22, "B4", -3), (0.36, "D#5", 0), (3, "C#5", -1), (4.5, "B4", -2), (6, "F#4", -2)],
    [(0, "B3", 0), (2, "F#4", -1), (3, "G#4", -1), (5, "D#4", -1), (8, "C#4", -3)],
    [(2, "F#5", -3), (3.5, "D#5", -2), (4, "C#5", -2), (7, "D#5", -4)],
]
FLUTE_S = [
    [(8.5, "F#4", 2.4), (11, "G#4", 1.0), (12, "D#4", 3.6)],
    [(9, "B4", 2.2), (11.2, "G#4", 1.0), (12.2, "F#4", 3.6)],
    [(8, "G#4", 3.0), (11, "F#4", 1.4), (12.4, "C#4", 3.4)],
    [(9, "C#5", 1.8), (10.8, "B4", 1.4), (12.2, "G#4", 3.6)],
]


def source_eveil():
    p = Piece("source-eveil", 8 * SECTION)
    for s, a in enumerate(["I", "VI", "IV", "V", "I", "VI", "IV", "V"]):
        p.accord(s, SOURCE[a], "doux", -15)
        if s >= 3:
            p.choeur(s, SOURCE[a][2:4], -16)
        if s >= 2:
            p.goutte_a_goutte(s, "mbira", SOURCE[a][1:] + SOURCE[a][3:1:-1], -16)
    for t, n, g in [(0, "B3", 0), (32, "F#3", -2), (64, "B3", -1), (96, "G#3", -2)]:
        p.bol(t, n, -11 + g, 0.2 if t % 64 else -0.2)
    for s, k in [(0, 0), (1, 4), (2, 2), (4, 3), (5, 1), (6, 5)]:
        p.phrase("cithare", "cithare", s, CITHARE[k], -10, -0.25)
    for s, k in [(1, 0), (3, 2), (5, 1), (7, 3)]:
        p.flute("flute-basse", s, FLUTE_S[k], -7, 0.3)
    return p


PAS_S = {
    "I": ["B3", "F#4", "B4", "F#4", "D#5", None, "C#5", "F#4"],
    "VI": ["G#3", "D#4", "B4", "D#4", "C#5", None, "B4", "D#4"],
    "IV": ["B3", "F#4", "G#4", "F#4", "D#5", None, "B4", "F#4"],
    "V": ["C#4", "F#4", "G#4", "F#4", "C#5", None, "B4", "G#4"],
    "II": ["C#4", "G#4", "B4", "F#4", "D#5", None, "C#5", "G#4"],
}


def grave(notes, f):
    """Fondamentale au premier temps, quinte au contretemps du troisième, relance quand la plage est pleine."""
    n, q = notes[0], notes[1]
    return [(0, n, 0), (2.5, q, -4)] + ([(3.5, n, -7)] if f == 3 else [])


def source_corps():
    p = Piece("source-corps", 12 * SECTION)
    suite = [["I"], ["I"], ["VI"], ["IV", "V"], ["I", "VI"], ["II", "IV"], ["V"], ["I", "IV"], ["VI", "II"], ["IV", "V"], ["VI"], ["IV"]]
    force = [1, 2, 2, 3, 3, 3, 2, 3, 3, 3, 2, 1]
    p.trame(SOURCE, suite, force, PAS_S, grave, "mbira", haut="harpe")
    doux = [(0, TAMBOUR + "HDrumL_Hit_v3_rr1_Sum.wav", 0), (2.5, TAMBOUR + "HDrumL_Hit_v2_rr1_Sum.wav", -6)]
    plein = doux + [(1, TAMBOUR + "HDrumS_Hit_v2_rr1_Sum.wav", -9), (2, TAMBOUR + "HDrumL_HitMuted_v3_rr1_Sum.wav", -7),
                    (3, TAMBOUR + "HDrumS_Hit_v2_rr2_Sum.wav", -8), (3.5, TAMBOUR + "HDrumS_Hit_v2_rr1_Sum.wav", -12)]
    for s in range(12):
        p.tambour(s, plein if force[s] >= 2 else doux, -9 if force[s] == 3 else -11)
    for t, n in [(0, "B3"), (64, "F#4"), (128, "B3")]:
        p.bol(t, n, -14)
    for s, k in [(1, 0), (3, 2), (4, 3), (6, 1), (7, 4), (8, 0), (9, 3), (11, 5)]:
        p.phrase("cithare", "cithare", s, CITHARE[k], -9, -0.25)
    for s, k in [(2, 1), (5, 3), (7, 0), (10, 2)]:
        p.flute("flute-basse", s, FLUTE_S[k], -8, 0.3)
    return p


def percussions_elan(p, force):
    """Deux pas par seconde : un battement de peau à chaque pas, le grave une fois sur deux, la main entre les deux."""
    for s, f in enumerate(force):
        m = [(t, TAMBOUR + "HDrumL_Hit_v3_rr%d_Sum.wav" % (1 + t % 2), 0 if t == 0 else -3) for t in range(4)]
        m += [(t + 0.5, TAMBOUR + "HDrumS_HitMuted_v2_rr%d_Sum.wav" % (1 + t % 2), -8) for t in range(4)]
        if f == 3:
            m += [(1.75, MAIN + "3_hit_vl1_rr1.wav", -13), (2.25, MAIN + "3_hit_vl1_rr2.wav", -15), (3.75, MAIN + "2_hit_vl1_rr1.wav", -15)]
        p.tambour(s, m, -9)


def grave_elan(notes, f):
    n, q = notes[0], notes[1]
    return [(0, n, 0), (1.5, n, -5), (2, q, -3), (3, n, -4), (3.5, q, -6)]


def source_elan():
    p = Piece("source-elan", 8 * SECTION, tambour=-5, ostinato=-1, basse=-4, nappe=-3, grain=-15)
    suite = [["I", "VI"], ["IV", "V"], ["I", "II"], ["IV"], ["VI", "IV"], ["I", "V"], ["VI", "II"], ["IV", "V"]]
    force = [2, 3, 3, 2, 3, 3, 3, 3]
    p.trame(SOURCE, suite, force, PAS_S, grave_elan, "mbira", haut="marimba")
    percussions_elan(p, force)
    for s, k in [(0, 0), (1, 3), (3, 2), (4, 4), (6, 3), (7, 0)]:
        p.phrase("cithare", "cithare", s, CITHARE[k], -9, -0.25)
    for s, k in [(2, 0), (5, 3)]:
        p.flute("flute-tenor", s, FLUTE_S[k], -8, 0.3)
    return p


# Pour le retour seulement : moins de notes, plus de place entre elles
CITHARE_R = [
    [(0, "B4", -1), (3, "G#4", -2), (6, "F#4", -2)],
    [(1, "D#4", -1), (4, "F#4", -1), (5, "G#4", -2), (9, "B4", -3)],
    [(0, "C#5", -2), (2, "B4", -1), (5, "D#4", -2), (10, "F#4", -3)],
]
FLUTE_SR = [
    [(6, "D#4", 3.0), (9, "F#4", 2.0), (11.2, "G#4", 4.2)],
    [(5, "G#4", 2.4), (7.6, "B4", 1.6), (9.4, "C#5", 2.0), (11.6, "F#4", 4.2)],
    [(7, "B4", 4.0), (11.5, "D#4", 4.2)],
]


def source_retour():
    p = Piece("source-retour", 20 * SECTION, ostinato=-6)
    suite = ["I", "IV", "I", "VI", "IV", "I", "VI", "IV", "I", "V", "VI", "II", "IV", "I", "II", "VI", "IV", "I", "VI", "V"]
    for s, a in enumerate(suite):
        p.accord(s, SOURCE[a], "doux", -15, 6, 8)
        if 10 <= s < 16:                    # au milieu, les verres prennent le relais des lames frottées
            p.accord(s, SOURCE[a][2:4], "verres", -17, 7, 8)
            p.choeur(s, SOURCE[a][2:4], -17, "o")
        else:
            p.accord(s, SOURCE[a][2:4], "archet", -17, 7, 8)
            p.choeur(s, SOURCE[a][2:4], -16)
        if 11 <= s < 15:
            p.goutte_a_goutte(s, "harpe", SOURCE[a][1:] + SOURCE[a][3:1:-1], -16, -0.3)
    for i, (n, g) in enumerate([("B3", 0), ("F#4", -4), ("B2", 0), ("D#4", -4), ("F#3", -1),
                                ("G#3", -2), ("B3", -1), ("C#4", -4), ("F#3", -1), ("F#4", -4)]):
        p.bol(i * 32 + (0 if i % 2 == 0 else 4), n, -10 + g, (-1) ** i * 0.25, 0.2)
    p.vagues(10, -22)                       # six vagues par minute, le rythme d'une respiration lente
    for table, s, k in [(CITHARE, 1, 4), (CITHARE, 4, 1), (CITHARE, 7, 0), (CITHARE_R, 10, 0), (CITHARE_R, 15, 2), (CITHARE_R, 18, 1)]:
        p.phrase("cithare", "cithare", s, table[k], -13, -0.25, 0.6)
    for table, nom, s, k in [(FLUTE_S, "flute-basse", 2, 2), (FLUTE_S, "flute-basse", 5, 0), (FLUTE_S, "flute-basse", 8, 1),
                             (FLUTE_SR, "flute-tenor", 12, 0), (FLUTE_SR, "flute-tenor", 14, 1), (FLUTE_SR, "flute-basse", 17, 2)]:
        p.flute(nom, s, table[k], -9, 0.3, 0.9)
    return p


# =================================================================================================
# « Temple » : gamme japonaise yo sur si (si do# mi fa# la), sans tierce, ni gaie ni triste.
# Flûte droite, harpe jouée comme un koto, poisson de bois, grands bols.
# =================================================================================================

TEMPLE = {
    "I": ["B2", "F#3", "B3", "F#4", "C#5"],
    "IV": ["E3", "B3", "E4", "F#4", "A4"],
    "VII": ["A2", "E3", "B3", "C#4", "E4", "B4"],
    "V": ["F#2", "C#3", "F#3", "B3", "C#4", "A4"],
    "II": ["C#3", "E3", "B3", "E4", "F#4", "B4"],
}
KOTO = [
    [(0, "B4", 0), (1, "A4", -2), (1.5, "F#4", -1), (3, "E4", 0), (6, "F#4", -3)],
    [(0, "E4", -1), (0.5, "F#4", -2), (1, "B4", 0), (3, "C#5", 0), (4, "B4", -2), (6.5, "F#4", -2)],
    [(1, "F#5", -2), (2, "E5", -2), (2.5, "C#5", -2), (4, "B4", -1), (7, "C#5", -4)],
    [(0, "B3", 0), (0.09, "F#4", -2), (0.18, "B4", -1), (4, "E4", -1), (5, "F#4", -2), (7, "B3", -2)],
    [(0, "A4", -1), (2, "B4", -1), (3, "E5", 0), (4.5, "C#5", -2), (6, "B4", -3)],
]
FLUTE_T = [
    [(8.5, "B4", 3.0), (11.5, "C#5", 0.8), (12.3, "F#4", 3.6)],
    [(8, "E5", 2.4), (10.4, "C#5", 1.0), (11.4, "B4", 4.2)],
    [(9, "F#4", 1.6), (10.6, "A4", 1.2), (11.8, "B4", 4.0)],
    [(8.2, "C#5", 2.6), (10.8, "B4", 1.0), (11.8, "E4", 4.0)],
]


def temple_eveil():
    p = Piece("temple-eveil", 8 * SECTION)
    for s, a in enumerate(["I", "I", "IV", "VII", "I", "V", "IV", "VII"]):
        p.accord(s, TEMPLE[a], "doux", -17)
        p.accord(s, TEMPLE[a][-2:], "verres", -16, 6, 8)
        if s >= 3:
            p.choeur(s, [n for n in TEMPLE[a] if 57 <= midi(n) <= 66][:2], -16)
            p.goutte_a_goutte(s, "harpe", TEMPLE[a][1:] + TEMPLE[a][-2:2:-1], -16, -0.3)
    for t, n, g in [(0, "B2", 1), (48, "E3", -1), (80, "F#3", -1)]:
        p.bol(t, n, -8 + g, 0, 0.4)
    for s, k in [(1, 0), (3, 3), (4, 1), (6, 4)]:
        p.phrase("koto", "harpe", s, KOTO[k], -8, 0.25)
    for s, k in [(0, 2), (2, 0), (5, 1), (7, 3)]:
        p.flute("flute-tenor", s, FLUTE_T[k], -8, -0.2)
    return p


PAS_T = {
    "I": ["B3", "F#4", None, "B4", "E4", "F#4", "C#5", None],
    "IV": ["B3", "E4", None, "A4", "F#4", "E4", "B4", None],
    "VII": ["A3", "E4", None, "B4", "C#4", "E4", "A4", None],
    "V": ["C#4", "F#4", None, "A4", "E4", "F#4", "B4", None],
    "II": ["C#4", "E4", None, "B4", "F#4", "A4", "E5", None],
}


def poisson(p, force):
    """Poisson de bois : un temps par seconde."""
    for s, f in enumerate(force):
        for t in range(SECTION if f >= 2 else 0):
            if t % 4 != 3 or f == 3:
                p.poser("bois", goutte("F#4" if t % 4 == 0 else "B3", 0.28, 0.35), s * SECTION + t,
                        (-20 if t % 4 else -18) + p.h.uniform(-1, 0.5), -0.2, 0.3)


def temple_corps():
    p = Piece("temple-corps", 12 * SECTION)
    suite = [["I"], ["I"], ["IV"], ["I", "VII"], ["IV", "II"], ["VII", "V"], ["I"], ["IV", "VII"], ["II", "V"], ["I", "IV"], ["VII"], ["V"]]
    force = [1, 2, 2, 3, 3, 3, 2, 3, 3, 3, 2, 1]
    p.trame(TEMPLE, suite, force, PAS_T, grave, "harpe", nappe=-18, haut="mbira")
    peau = [(0, "Membranophones/Struck Membranophones/Tom 1/Mallet/" + n, 0) for n in tom()]
    for s in range(12):
        p.accord(s, TEMPLE[suite[s][0]][-2:], "verres", -18, 6, 8)
        p.tambour(s, peau + [(2.5, TAMBOUR + "HDrumL_Hit_v2_rr2_Sum.wav", -5)], -10)
    poisson(p, force)
    for t, n in [(0, "B2"), (64, "E3"), (128, "F#3")]:
        p.bol(t, n, -10)
    for s, k in [(1, 3), (3, 0), (4, 4), (5, 2), (7, 1), (9, 2), (10, 0)]:
        p.phrase("koto", "cithare", s, KOTO[k], -9, 0.25)
    for s, k in [(0, 2), (2, 1), (6, 3), (8, 1), (11, 2)]:
        p.flute("flute-tenor", s, FLUTE_T[k], -9, -0.2)
    return p


def temple_elan():
    p = Piece("temple-elan", 8 * SECTION, tambour=-5, ostinato=-1, basse=-4, nappe=-3, grain=-15, bois=-9)
    suite = [["I", "IV"], ["VII", "V"], ["I", "II"], ["IV"], ["I", "VII"], ["IV", "II"], ["I", "V"], ["IV", "VII"]]
    force = [2, 3, 3, 2, 3, 3, 3, 3]
    p.trame(TEMPLE, suite, force, PAS_T, grave_elan, "harpe", nappe=-18, haut="marimba")
    percussions_elan(p, force)
    poisson(p, force)
    for s, k in [(0, 3), (2, 1), (3, 4), (5, 2), (7, 1)]:
        p.phrase("koto", "cithare", s, KOTO[k], -9, 0.25)
    for s, k in [(1, 0), (4, 1), (6, 3)]:
        p.flute("flute-tenor", s, FLUTE_T[k], -9, -0.2)
    return p


def tom():
    d = os.path.join(os.environ.get("VCSL", os.path.expanduser("~/sgossner/vcsl")), "Membranophones/Struck Membranophones/Tom 1/Mallet")
    return sorted(f for f in os.listdir(d) if "HitM_v2_rr1" in f)


KOTO_R = [
    [(0, "F#4", -1), (3, "A4", -2), (4, "B4", -1), (8, "E4", -3)],
    [(1, "C#5", -2), (3, "B4", -1), (7, "F#4", -2)],
    [(0, "B3", -1), (2, "E4", -1), (5, "F#4", -1), (9, "A4", -3)],
]
FLUTE_TR = [      # l'une demande, l'autre répond, une octave plus bas ou presque
    [(1, "F#5", 2.2), (3.4, "E5", 1.2), (4.8, "C#5", 3.2)],
    [(9, "F#4", 2.4), (11.6, "E4", 4.0)],
    [(1.5, "B4", 2.0), (3.6, "C#5", 1.2), (5, "E5", 3.4)],
    [(9.5, "A4", 1.8), (11.5, "B3", 4.2)],
]


def temple_retour():
    p = Piece("temple-retour", 20 * SECTION, ostinato=-6)
    suite = ["I", "IV", "VII", "I", "IV", "I", "V", "IV", "VII", "IV", "II", "VII", "IV", "II", "I", "VII", "IV", "V", "I", "IV"]
    for s, a in enumerate(suite):
        p.accord(s, TEMPLE[a], "doux", -17, 6, 8)
        if 10 <= s < 16:                    # au milieu, les verres se taisent : deux flûtes se répondent
            p.accord(s, TEMPLE[a][-2:], "archet", -17, 7, 8)
        else:
            p.accord(s, TEMPLE[a][-3:], "verres", -15, 7, 8)
        p.choeur(s, [n for n in TEMPLE[a] if 57 <= midi(n) <= 66][:2], -16, "o" if 10 <= s < 16 else "ou")
        if 16 <= s < 19:
            p.goutte_a_goutte(s, "harpe", TEMPLE[a][1:] + TEMPLE[a][-2:2:-1], -16, -0.3)
    for i, n in enumerate(["B2", "F#3", "E3", "B3", "F#3", "C#3", "E3", "B2", "A3", "F#3"]):
        p.bol(i * 32 + (0 if i < 5 else 4), n, -8 - 2 * (i % 2), (-1) ** i * 0.2, 0.25)
    for table, s, k in [(KOTO, 2, 0), (KOTO, 5, 3), (KOTO, 8, 4), (KOTO_R, 10, 0), (KOTO_R, 13, 1), (KOTO_R, 18, 2)]:
        p.phrase("koto", "harpe", s, table[k], -11, 0.25, 0.6)
    for table, nom, s, k in [(FLUTE_T, "flute-tenor", 1, 0), (FLUTE_T, "flute-tenor", 4, 2), (FLUTE_T, "flute-tenor", 6, 1), (FLUTE_T, "flute-tenor", 9, 3),
                             (FLUTE_TR, "flute-tenor", 11, 0), (FLUTE_TR, "flute-basse", 11, 1),
                             (FLUTE_TR, "flute-tenor", 14, 2), (FLUTE_TR, "flute-basse", 14, 3), (FLUTE_T, "flute-basse", 17, 0)]:
        p.flute(nom, s, table[k], -10, -0.2 if nom == "flute-tenor" else 0.3, 0.95)
    return p


# =================================================================================================
# « Rivage » : ré majeur pentatonique (ré mi fa# la si) sur un bourdon de harpe.
# Vibraphone, flûte basse, ressac.
# =================================================================================================

RIVAGE = {
    "I": ["D3", "A3", "D4", "F#4", "A4", "E5"],
    "VI": ["B2", "F#3", "D4", "E4", "A4", "D5"],
    "IV": ["G2", "D3", "B3", "F#4", "A4", "D5"],
    "II": ["E3", "B3", "D4", "F#4", "A4"],
    "V": ["A2", "E3", "B3", "D4", "E4", "A4"],
}
LAMES = [
    [(0, "A4", -1), (1, "D5", 0), (2.5, "E5", -1), (4, "B4", -1), (7, "A4", -3)],
    [(0, "F#5", -1), (1.5, "E5", -1), (2, "D5", -1), (4, "A4", 0), (6, "B4", -3)],
    [(1, "D4", -1), (2, "A4", -1), (3, "B4", -1), (5, "F#4", -1), (8, "E4", -3)],
    [(0, "B4", -1), (2, "A4", -1), (3, "F#4", -1), (4, "A4", -2), (6.5, "D5", -3)],
]
FLUTE_R = [
    [(8.3, "A4", 3.2), (11.5, "B4", 1.0), (12.5, "F#4", 3.4)],
    [(8.8, "D5", 2.0), (10.8, "B4", 1.2), (12, "A4", 3.8)],
    [(8, "F#4", 2.6), (10.6, "E4", 1.4), (12, "D4", 3.8)],
    [(9, "E4", 1.4), (10.4, "F#4", 1.4), (11.8, "A4", 4.0)],
]


def bourdon(p, gain):
    """À la manière d'un tanpura, sur les cordes graves de la harpe : quinte, tonique, tonique, tonique grave."""
    for t in np.arange(0, p.duree, 8):
        for k, n in enumerate(["A3", "D4", "D4", "D3"]):
            p.poser("bourdon", ins("harpe").note(n, 7, 0.004, 3), t + 2 * k + p.h.uniform(0, 0.05),
                    gain - (0, 3, 5, 0)[k], 0.2 * (k - 1.5), 0.55)


def rivage_eveil():
    p = Piece("rivage-eveil", 8 * SECTION)
    bourdon(p, -18)
    p.vagues(12.8, -20)
    for s, a in enumerate(["I", "I", "VI", "IV", "I", "II", "IV", "VI"]):
        p.accord(s, RIVAGE[a], "doux", -16)
        if s >= 3:
            p.choeur(s, RIVAGE[a][2:4], -16)
        if s >= 2:
            p.goutte_a_goutte(s, "harpe", RIVAGE[a][1:] + RIVAGE[a][-2:1:-1], -16)
    for t, n in [(0, "D3"), (64, "A3")]:
        p.bol(t, n, -11)
    for s, k in [(1, 0), (2, 2), (4, 1), (6, 3), (7, 0)]:
        p.phrase("lames", "vibraphone", s, LAMES[k], -14, 0.2, 0.55)
    for s, k in [(0, 3), (3, 2), (5, 0)]:
        p.flute("flute-basse", s, FLUTE_R[k], -8, -0.25)
    return p


PAS_R = {
    "I": ["D4", "A4", "D5", "F#5", "E5", "D5", "A4", None],
    "VI": ["B3", "F#4", "B4", "E5", "D5", "B4", "F#4", None],
    "IV": ["D4", "B4", "D5", "F#5", "A4", "D5", "B4", None],
    "II": ["B3", "E4", "A4", "D5", "F#5", "D5", "A4", None],
    "V": ["A3", "E4", "A4", "D5", "E5", "B4", "A4", None],
}


def rivage_corps():
    p = Piece("rivage-corps", 12 * SECTION)
    suite = [["I"], ["I"], ["VI"], ["IV", "V"], ["I", "VI"], ["II", "V"], ["IV"], ["I", "II"], ["VI", "IV"], ["I", "V"], ["II"], ["IV"]]
    force = [1, 2, 2, 3, 3, 3, 2, 3, 3, 3, 2, 1]
    bourdon(p, -20)
    p.trame(RIVAGE, suite, force, PAS_R, grave, "harpe", nappe=-17, haut="mbira")
    peau = [(0, TAMBOUR + "HDrumL_Hit_v3_rr2_Sum.wav", 0), (1.5, TAMBOUR + "HDrumS_Hit_v2_rr1_Sum.wav", -8),
            (2, TAMBOUR + "HDrumL_HitMuted_v3_rr2_Sum.wav", -6), (3, TAMBOUR + "HDrumL_Hit_v2_rr2_Sum.wav", -6),
            (3.5, TAMBOUR + "HDrumS_Hit_v2_rr2_Sum.wav", -11)]
    for s in range(12):
        p.tambour(s, peau if force[s] >= 2 else peau[:1], -9 if force[s] == 3 else -11)
    for s, k in [(1, 0), (3, 1), (5, 3), (6, 2), (8, 0), (9, 3), (10, 1)]:
        p.phrase("lames", "vibraphone", s, LAMES[k], -14, 0.2, 0.45)
    for s, k in [(0, 3), (2, 2), (4, 1), (7, 0), (9, 2), (11, 3)]:
        p.flute("flute-basse", s, FLUTE_R[k], -9, -0.25)
    return p


def rivage_elan():
    p = Piece("rivage-elan", 8 * SECTION, tambour=-5, ostinato=-1, basse=-4, nappe=-3, grain=-15)
    suite = [["I", "VI"], ["IV", "V"], ["I", "II"], ["IV"], ["VI", "IV"], ["I", "V"], ["VI", "II"], ["IV", "V"]]
    force = [2, 3, 3, 2, 3, 3, 3, 3]
    p.trame(RIVAGE, suite, force, PAS_R, grave_elan, "harpe", nappe=-17, haut="marimba")
    percussions_elan(p, force)
    for s, k in [(0, 0), (1, 3), (3, 1), (5, 0), (6, 1)]:
        p.phrase("lames", "vibraphone", s, LAMES[k], -14, 0.2, 0.45)
    for s, k in [(2, 2), (4, 0), (7, 3)]:
        p.flute("flute-tenor", s, FLUTE_R[k], -9, -0.25)
    return p


LAMES_R = [
    [(0, "D5", -1), (3, "B4", -1), (6, "A4", -2)],
    [(1, "E5", -2), (3, "D5", -1), (7, "F#4", -2)],
    [(0, "F#4", -1), (2, "A4", -1), (5, "B4", -1), (9, "D5", -3)],
]
FLUTE_RR = [
    [(6, "A4", 3.0), (9.2, "D5", 2.0), (11.4, "B4", 4.2)],
    [(7, "F#5", 2.4), (9.6, "E5", 1.6), (11.4, "A4", 4.2)],
    [(5.5, "B4", 2.6), (8.4, "A4", 1.8), (10.4, "E4", 1.4), (12, "F#4", 3.8)],
]


def rivage_retour():
    p = Piece("rivage-retour", 20 * SECTION, ostinato=-6)
    p.vagues(10, -17)
    bourdon(p, -23)
    suite = ["I", "IV", "I", "VI", "IV", "I", "II", "VI", "IV", "IV", "VI", "II", "V", "IV", "II", "VI", "I", "V", "IV", "V"]
    for s, a in enumerate(suite):
        p.accord(s, RIVAGE[a], "doux", -15, 6, 8)
        milieu = 10 <= s < 16
        p.accord(s, RIVAGE[a][2:4], "verres" if milieu else "archet", -19, 7, 8)
        p.choeur(s, RIVAGE[a][2:4], -17 if milieu else -16, "o" if milieu else "ou")
        if 12 <= s < 16:
            p.goutte_a_goutte(s, "harpe", RIVAGE[a][1:] + RIVAGE[a][-2:1:-1], -16)
    for i, n in enumerate(["D3", "A3", "F#3", "D3", "A3", "B3", "E3", "A3", "D3", "F#3"]):
        p.bol(i * 32 + (0 if i < 5 else 4), n, -10, (-1) ** i * 0.2, 0.2)
    for table, s, k in [(LAMES, 2, 2), (LAMES, 6, 3), (LAMES_R, 10, 0), (LAMES_R, 13, 1), (LAMES_R, 18, 2)]:
        p.phrase("lames", "vibraphone", s, table[k], -17, 0.2, 0.65)
    for table, nom, s, k in [(FLUTE_R, "flute-basse", 1, 2), (FLUTE_R, "flute-basse", 4, 0), (FLUTE_R, "flute-basse", 8, 3),
                             (FLUTE_RR, "flute-tenor", 11, 0), (FLUTE_RR, "flute-tenor", 15, 1), (FLUTE_RR, "flute-basse", 17, 2)]:
        p.flute(nom, s, table[k], -10, -0.25, 0.9)
    return p


# =================================================================================================
# Couches discrètes, mélangées par l'app
# =================================================================================================


def brun(duree=40):
    """Bruit brun (énergie en 1/f²), périodique par construction, avec un ressac à peine sensible."""
    n = duree * SR
    h = np.random.default_rng(3)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.where(f > 0, 1 / np.maximum(f, 1), 0) / np.sqrt(1 + (70 / np.maximum(f, 1)) ** 4)
    commun = np.exp(2j * np.pi * h.random(len(f)))
    y = np.stack([np.fft.irfft(g * (0.6 * commun + 0.8 * np.exp(2j * np.pi * h.random(len(f)))), n) for _ in range(2)])
    y /= np.abs(y).max()
    t = np.arange(n) / SR
    return y * db(1.5 * np.sin(2 * np.pi * t / 10))


PLAGES = {
    "source-eveil": source_eveil, "source-corps": source_corps, "source-elan": source_elan, "source-retour": source_retour,
    "temple-eveil": temple_eveil, "temple-corps": temple_corps, "temple-elan": temple_elan, "temple-retour": temple_retour,
    "rivage-eveil": rivage_eveil, "rivage-corps": rivage_corps, "rivage-elan": rivage_elan, "rivage-retour": rivage_retour,
}
NOMS_A = {"source": "Source", "temple": "Temple", "rivage": "Rivage"}
COUCHES = {
    # id : (fabrique, couche qu'on coupe d'un bloc dans l'app, nom, blocs, sonie en LUFS : déjà au bon niveau sous une musique à -26)
    "brun": (brun, "brun", "Bruit brun", ["eveil", "corps", "elan", "retour"], -38),
}
# Une hauteur par oreille (gauche, droite) : au casque, on perçoit un battement à leur écart. L'app les produit elle-même :
# une note tenue ne supporte pas le raccord d'une boucle, même juste à quelques millièmes de seconde.
# `gain` : crête de la note, en dB ; l'app y ajoute son octave grave, à un quart.
NOTES = [
    {"id": "battements-alpha", "nom": "Battements 10 Hz", "couche": "battements", "blocs": ["eveil", "corps", "elan"], "notes": [242, 252], "gain": -39.8},
    {"id": "battements-theta", "nom": "Battements 6 Hz", "couche": "battements", "blocs": ["retour"], "notes": [244, 250], "gain": -37.8},
]


def livrer(id_, y, wav):
    n = y.shape[1]
    q = QUEUE * SR
    z = np.tile(y, (1, int(np.ceil((n + q) / n))))[:, : n + q]
    assert np.abs(z).max() < 0.95, id_
    ecrire(z, os.path.join(SORTIE, id_ + ".mp3"), DEBIT)
    if wav:
        sf.write(os.path.join(wav, id_ + ".wav"), z.T, SR)
    return {"s": round(z.shape[1] / SR, 3), "f": id_ + ".mp3", "boucle": [2, 2 + n / SR]}


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--seulement", nargs="*")
    a.add_argument("--wav")
    o = a.parse_args()
    os.makedirs(SORTIE, exist_ok=True)
    chemin = os.path.join(SORTIE, "index.json")
    index = {e["id"]: e for e in json.load(open(chemin))} if os.path.exists(chemin) else {}
    for id_, f in PLAGES.items():
        if o.seulement and id_ not in o.seulement:
            continue
        print(id_)
        amb, bloc = id_.split("-")
        index[id_] = {"id": id_, "nom": NOMS_A[amb], "ambiance": amb, "bloc": bloc, **livrer(id_, f().rendre(True), o.wav)}
    for id_, (f, couche, nom, blocs, sonie) in COUCHES.items():
        if o.seulement and id_ not in o.seulement:
            continue
        y = f()
        y *= db(sonie - pyloudnorm.Meter(SR).integrated_loudness(y.T))
        index[id_] = {"id": id_, "nom": nom, "couche": couche, "blocs": blocs, "gain": 0, **livrer(id_, y, o.wav)}
    if os.path.exists(chemin):              # une autre plage a pu être rendue en parallèle
        index = {**{e["id"]: e for e in json.load(open(chemin))}, **{k: index[k] for k in o.seulement or index}}
    index.update({e["id"]: e for e in NOTES})
    ordre = [*PLAGES, *COUCHES, *(e["id"] for e in NOTES)]
    json.dump(sorted(index.values(), key=lambda e: ordre.index(e["id"])), open(chemin, "w"), ensure_ascii=False, indent=1)
