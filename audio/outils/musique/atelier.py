"""Banc de son commun à la musique et aux signaux de séance.

Tout est rendu sur une bande circulaire : ce qui dépasse la fin revient au début.
Une plage est donc exactement périodique, sans point de couture à cacher.

Instruments : échantillons de la Versilian Community Sample Library (CC0, domaine public),
et synthèse pour les bols, les nappes, le bruit brun et la salle.
"""
import glob
import os
import re

import numpy as np
import soundfile as sf
from scipy.ndimage import map_coordinates
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

SR = 44100
VCSL = os.environ.get("VCSL", os.path.expanduser("~/sgossner/vcsl"))
NOMS = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def midi(n):
    """« F#4 » -> 66 (la 440 = A4 = 69)."""
    if not isinstance(n, str):
        return n
    m = re.fullmatch(r"([A-Ga-g]#?)(-?\d)", n)
    return NOMS[m[1].upper()] + 12 * (int(m[2]) + 1)


def hz(n):
    return 440.0 * 2 ** ((midi(n) - 69) / 12)


def db(x):
    return 10 ** (x / 20)


def filtre(x, f, genre, ordre=2):
    return sosfiltfilt(butter(ordre, f, genre, fs=SR, output="sos"), x, axis=-1)


def fondus(x, entree, sortie):
    x = np.array(x, dtype=float)
    a, b = int(entree * SR), int(sortie * SR)
    a, b = min(a, x.shape[-1]), min(b, x.shape[-1])
    if a:
        x[..., :a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b:
        x[..., -b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


# --- Instruments échantillonnés -------------------------------------------------------------


class Instrument:
    """Choisit l'échantillon le plus proche, l'accorde, et le transpose."""

    def __init__(self, motif, decalage=12, accord=True, note=r"_?([A-G]#?)(-?\d)_"):
        self.sons = []
        for p in sorted(glob.glob(os.path.join(glob.escape(VCSL), motif))):
            m = re.search(note, os.path.basename(p))
            if m:
                self.sons.append([midi(m[1] + m[2]) + decalage, p, None])
        assert self.sons, motif
        self.accord = accord

    def _charger(self, s):
        if s[2] is None:
            x, sr = sf.read(s[1], always_2d=True)
            x = x.T if x.shape[1] == 2 else np.repeat(x.T, 2, axis=0)
            amp = np.abs(x).max(0)
            debut = max(0, int(np.argmax(amp > amp.max() * 0.03)) - int(0.004 * sr))
            x = x[:, debut:]
            ecart = self._ecart(x.mean(0), sr, s[0]) if self.accord else 0.0
            s[2] = (x / (np.abs(x).max() + 1e-9), sr, ecart)
        return s[2]

    @staticmethod
    def _ecart(x, sr, n):
        """Écart de justesse en demi-tons, mesuré sur la fondamentale ou l'octave."""
        x = x[int(0.12 * sr): int(1.6 * sr)]
        S = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 19))
        f = np.fft.rfftfreq(1 << 19, 1 / sr)
        meilleur = (0, 0.0)
        for h in (1, 2):
            c = hz(n) * h
            z = (f > c * 2 ** (-0.7 / 12)) & (f < c * 2 ** (0.7 / 12))
            k = np.argmax(np.where(z, S, 0))
            if S[k] > meilleur[0]:
                meilleur = (S[k], 12 * np.log2(f[k] / c))
        return meilleur[1]

    def note(self, n, duree=None, entree=0.0, sortie=0.4, glisse=None):
        """glisse(t) -> demi-tons, t en secondes."""
        n = midi(n)
        s = min(self.sons, key=lambda s: (abs(s[0] - n), s[0] - n))
        x, sr, ecart = self._charger(s)
        pas = 2 ** ((n - s[0] - ecart) / 12) * sr / SR
        m = int(x.shape[1] / pas)
        if duree is not None:
            m = min(m, int(duree * SR))
        if glisse is None:
            pos = np.arange(m) * pas
        else:
            t = np.arange(m) / SR
            pos = np.cumsum(pas * 2 ** (np.broadcast_to(glisse(t), t.shape) / 12))
        if pas > 1.2:
            x = sosfilt(butter(4, min(0.95, 0.9 / pas), "low", output="sos"), x)
        y = np.stack([map_coordinates(c, [pos], order=3, mode="constant") for c in x])
        return fondus(y, entree, sortie)


# --- Synthèse -------------------------------------------------------------------------------


def bol(n, duree=22.0, dur=0.35, graine=0, battement=1.0, tiers=5.04):
    """Bol chantant frappé au maillet de feutre.

    Synthèse modale : chaque mode d'un bol réel est un doublet de fréquences très proches,
    d'où son battement lent (Inácio, Henrique et Antunes, 2006). Les rapports des modes sont
    ceux d'un bol, arrondis vers des intervalles justes : quinte (3), puis tierce (5,04) ou quarte (5,33)
    selon la gamme. `dur` : dureté du maillet, 0 à 1.
    """
    h = np.random.default_rng(graine)
    f0 = hz(n)
    t = np.arange(int(duree * SR)) / SR
    y = np.zeros((2, len(t)))
    # rapport, amplitude, T60 (s), écart du doublet (Hz)
    modes = [(1.0, 1.0, 20.0, 0.55), (2.997, 0.62, 12.0, 0.9), (tiers, 0.30, 6.5, 1.7), (8.02, 0.13, 3.2, 2.6),
             (11.98, 0.06, 1.6, 3.9), (15.9, 0.03, 0.9, 5.0)]
    for i, (r, a, t60, d) in enumerate(modes):
        f = f0 * r
        if f > 9000:
            continue
        a = a * (0.35 + dur) ** (i * 0.75)
        t60 = t60 * (220 / f0) ** 0.45
        env = np.exp(-6.91 * t / t60) * (1 - np.exp(-t / (0.0025 + 0.004 * (1 - dur))))
        d *= battement
        p = h.uniform(0, 2 * np.pi)                    # en phase au choc : l'attaque est pleine
        q = 0.16 if i == 0 else 0.3                    # la fondamentale ondule à peine
        for v in range(2):
            y[v] += a * env * ((1 - q) * np.sin(2 * np.pi * (f - d / 2) * t + p)
                               + q * np.sin(2 * np.pi * (f + d / 2) * t + p + v * 0.9))
    choc = filtre(h.standard_normal((2, int(0.05 * SR))), 900 + 1800 * dur, "low")
    choc *= np.exp(-np.arange(choc.shape[1]) / (0.007 * SR))
    y[:, : choc.shape[1]] += 0.5 * dur * choc
    return fondus(y / np.abs(y).max(), 0, min(3.0, duree / 3))


def goutte(n, t60=0.7, brillance=0.3):
    """Goutte de bois : lame accordée (rapports 1, 3,93, 9,2 du marimba), attaque de 4 ms, son bref et rond."""
    t = np.arange(int(t60 * 1.3 * SR)) / SR
    f0 = hz(n)
    chute = 0.35 * np.exp(-t / 0.012)                  # la hauteur se pose en quelques millièmes
    phase = 2 * np.pi * f0 * np.cumsum(2 ** (chute / 12)) / SR
    y = np.exp(-6.91 * t / t60) * np.sin(phase)
    y += brillance * np.exp(-6.91 * t / (t60 * 0.28)) * np.sin(3.93 * phase)
    y += brillance * 0.25 * np.exp(-6.91 * t / (t60 * 0.12)) * np.sin(9.2 * phase)
    y *= 1 - np.exp(-t / 0.0018)
    return fondus(np.stack([y, y]), 0, t60 * 0.3)


def clochette(n, t60=1.5):
    """Petite clochette de temple, frappée au bois : partiels inharmoniques d'une coupe de métal, choc net de 3 ms."""
    t = np.arange(int(1.4 * SR)) / SR
    f0, h = hz(n), np.random.default_rng(midi(n))
    y = np.zeros(len(t))
    for r, a, q in [(1.0, 1.0, 1.0), (1.0035, 0.35, 0.9), (2.74, 0.55, 0.5), (5.21, 0.28, 0.24), (8.3, 0.1, 0.1)]:
        if f0 * r < 12000:
            y += a * np.exp(-6.91 * t / (t60 * q)) * np.sin(2 * np.pi * f0 * r * t)
    y *= 1 - np.exp(-t / 0.0006)
    m = int(0.02 * SR)
    y[:m] += 0.5 * filtre(h.standard_normal(m), [1800, 7000], "band", 1) * np.exp(-np.arange(m) / (0.003 * SR))
    return np.stack([y, y])


def etirer(x, duree, fenetre=0.32, graine=0):
    """Étirement extrême à phases aléatoires : d'une note, une nappe qui respire sans attaque."""
    h = np.random.default_rng(graine)
    x = np.atleast_2d(x)
    f = int(fenetre * SR) // 2 * 2
    saut = f // 2
    w = (1 - np.linspace(-1, 1, f) ** 2) ** 1.25
    nb = int(duree * SR / saut) + 2
    y = np.zeros((2, nb * saut + f))
    z = x.shape[1] - f - 1
    for i in range(nb):
        d = int(z * h.random())
        ph = np.exp(2j * np.pi * h.random(f // 2 + 1))
        ph2 = np.exp(1j * h.normal(0, 0.9, f // 2 + 1))     # largeur stéréo modérée
        for v in range(2):
            S = np.abs(np.fft.rfft(x[v % len(x), d: d + f] * w))
            y[v, i * saut: i * saut + f] += np.fft.irfft(S * ph * (ph2 if v else 1), f) * w
    y = filtre(y[:, saut: saut + int(duree * SR)], 1500, "low", 1)     # laisse le devant aux instruments
    return y / (np.abs(y).max() + 1e-9)


_nappes = {}


def nappe(source, n, duree, entree=4.0, sortie=5.0, graine=0):
    """Nappe tirée du milieu d'une note tenue."""
    cle = (id(source), midi(n), round(duree, 2), graine)
    if cle not in _nappes:
        x = source.note(n, sortie=0.05)
        z = x.shape[1]
        _nappes[cle] = etirer(x[:, int(z * 0.12): int(z * 0.62)], duree, graine=graine + midi(n))
    return fondus(_nappes[cle], entree, sortie)


def choeur(n, duree, voyelle="o", voix=6, graine=0):
    """Chœur de femmes bouche presque fermée, tenu, sans attaque : somme d'harmoniques passée dans les résonances d'une
    voyelle. Chaque voix a son écart de justesse, son vibrato et ses dérives : c'est ce qui fait entendre un groupe."""
    formants = {"o": [(420, 90, 1.0), (780, 100, 0.45), (2700, 220, 0.05)], "ou": [(330, 80, 1.0), (700, 100, 0.22), (2600, 220, 0.03)],
                "a": [(720, 110, 1.0), (1180, 130, 0.5), (2800, 220, 0.07)]}[voyelle]
    h = np.random.default_rng(graine * 100 + midi(n))
    r = 4                                              # calculé au quart de la fréquence : rien au-dessus de 3 kHz
    sr, m = SR / r, int(duree * SR / r)
    t, y = np.arange(m) / sr, np.zeros((2, m))
    lent = np.linspace(0, duree, max(4, int(duree * 2.5)))
    for v in range(voix):
        derive = np.interp(t, lent, h.normal(0, 5, len(lent)))              # centièmes de demi-ton
        ampleur = np.interp(t, lent, h.uniform(4, 16, len(lent)))
        cent = h.normal(0, 7) + derive + ampleur * np.sin(2 * np.pi * h.uniform(4.6, 5.6) * t + h.uniform(0, 6.28))
        phase = 2 * np.pi * np.cumsum(hz(n) * 2 ** (cent / 1200)) / sr
        nuance = np.interp(t, lent, h.uniform(0.6, 1.0, len(lent)))
        a = (h.uniform(-0.8, 0.8) + 1) * np.pi / 4
        x = np.zeros(m)
        for k in range(1, int(3000 / hz(n)) + 1):
            f = k * hz(n)
            g = sum(q / (1 + ((f - c) / b) ** 2) for c, b, q in formants) + 0.02
            x += g / k ** 0.5 * np.sin(k * phase + h.uniform(0, 6.28))
        y += np.outer([np.cos(a), np.sin(a)], x * nuance)
    y = resample_poly(y, r, 1, axis=1)
    return y / np.sqrt((y ** 2).mean()) * 0.2


def souffle_flute(m, graine=0):
    """Souffle de flûte : bruit filtré autour de l'embouchure."""
    h = np.random.default_rng(graine)
    return filtre(h.standard_normal((2, m)), [900, 4200], "band", 1)


# --- Salle et bande circulaire ----------------------------------------------------------------


def salle(t60_bas=4.6, t60_haut=1.5, predelai=0.028, graine=7):
    """Réponse d'une grande salle de bois et de pierre : bruit dont chaque bande décroît à son rythme."""
    h = np.random.default_rng(graine)
    n = int(t60_bas * 1.15 * SR)
    t = np.arange(n) / SR
    bruit = h.standard_normal((2, n))
    y = np.zeros_like(bruit)
    bornes = [90, 250, 600, 1400, 3200, 7000]
    for i in range(len(bornes) - 1):
        k = i / (len(bornes) - 2)
        t60 = t60_bas * (t60_haut / t60_bas) ** k
        y += filtre(bruit, [bornes[i], bornes[i + 1]], "band") * np.exp(-6.91 * t / t60) * (1 - 0.13 * i)
    y *= 1 - np.exp(-t / 0.035)
    y = np.pad(y, ((0, 0), (int(predelai * SR), 0)))
    return y / np.sqrt((y ** 2).sum(1).mean())


class Bande:
    def __init__(self, duree):
        self.duree = duree
        self.n = int(round(duree * SR))
        self.sec = np.zeros((2, self.n))
        self.envoi = np.zeros((2, self.n))

    def poser(self, x, t, gain=0.0, pan=0.0, salle=0.3):
        """gain en dB, pan de -1 à 1, salle = part envoyée à la réverbération."""
        x = np.atleast_2d(x)
        if x.shape[0] == 1:
            x = np.repeat(x, 2, axis=0)
        a = (pan + 1) * np.pi / 4
        g = db(gain) * np.array([[np.cos(a)], [np.sin(a)]]) * np.sqrt(2)
        x = x * g
        i = int(round((t % self.duree) * SR))
        while x.shape[1]:
            m = min(self.n - i, x.shape[1])
            self.sec[:, i: i + m] += x[:, :m]
            self.envoi[:, i: i + m] += x[:, :m] * salle
            x, i = x[:, m:], 0

    def rendre(self, ir, grave=75, douceur=5200):
        k = np.fft.rfft(np.pad(ir, ((0, 0), (0, self.n - ir.shape[1]))), axis=1)
        Y = np.fft.rfft(self.sec, axis=1) + np.fft.rfft(self.envoi, axis=1) * k
        # égalisation finale dans le domaine des fréquences : elle reste périodique
        f = np.fft.rfftfreq(self.n, 1 / SR) + 1e-9
        Y *= 1 / np.sqrt(1 + (grave / f) ** 4) / np.sqrt(1 + (f / douceur) ** 2)
        return np.fft.irfft(Y, self.n, axis=1)
