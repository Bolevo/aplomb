"""Second contrôle des phrases, plus sévère que la transcription de voix.py : ce qui est prononcé, son par son,
le naturel, la clarté, le débit, la hauteur, le volume et les bords.

    python audio/outils/voix/controler.py                     les phrases livrées ; affiche celles à reprendre
    python audio/outils/voix/controler.py --liste a.json      et les écrit, pour voix.py --prises
    python audio/outils/voix/controler.py --prises DOSSIER    parmi les prises de ce dossier, pose la meilleure de
                                                              chaque phrase si elle dépasse celle qui est livrée
    python audio/outils/voix/controler.py --prises DOSSIER --autres 2    et garde les deux suivantes, à dire en alternance

Une transcription corrige d'elle-même ce qu'elle entend : elle écrit « Penchez » même si la voix dit « Pinchez ».
Un modèle qui écrit des phonèmes, lui, note ce qui est dit. On compare à la prononciation qu'attend espeak-ng.
"""
import argparse
import difflib
import json
import os
import re
import subprocess
import sys
import warnings

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import voix as V  # noqa: E402

warnings.filterwarnings("ignore")
PHONEMES = "Cnam-LMSSC/wav2vec2-french-phonemizer"
HAUTEUR = 168                                         # Hz, médiane de la voix ; à changer avec elle
VOILEE = 14                                           # dB d'harmoniques au-dessus du bruit, sur les voyelles : la voix est à 20 en médiane
# espeak-ng et le modèle notent différemment une même prononciation : on les ramène à une écriture commune
MEMES = [(r"\((en|fr|fʁ)\)", ""), (r"[ˈˌː\s\-‿|.,]", ""), ("ɡ", "g"), ("[ʀr]", "ʁ"), ("ɒs?", "o"), ("ɜ", "ɛ"), ("œ̃|ɛ̃", "1"), ("ɔ̃", "2"), ("ɑ̃", "3"),
         ("[əøœ]", ""), ("ɔ", "o"), ("ɛ", "e"), ("ɑ", "a"), ("ɥ", "y"), ("ɲ", "nj"), ("ʒ(?=[ptksf])", "ʃ"), (r"(.)\1", r"\1")]
VOISINS = ["ʃʒ", "pb", "td", "sz", "uo", "ij", "yw", "uw", "kg", "fv"]     # souvent un simple effet de voisinage


def poids(attendu, dit):
    """Ce que pèse un écart : presque rien pour une liaison, la moitié pour deux sons voisins, sinon son nombre de sons."""
    if not dit and re.fullmatch("[aeiouy123]?[ztn][aeiouy123]?", attendu) or not attendu and dit in "ztn":
        return 0.3
    if len(attendu) == len(dit) == 1 and any({attendu, dit} == set(v) for v in VOISINS):
        return 0.5
    return max(len(attendu), len(dit))


def commune(p):
    for a, b in MEMES:
        p = re.sub(a, b, p)
    return p


class Mesure:
    def __init__(self):
        import espeakng_loader
        import torch
        from distillmos import ConvTransformerSQAModel
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        from transformers import AutoModelForCTC, AutoProcessor
        EspeakWrapper.set_library(espeakng_loader.get_library_path())
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        self.torch = torch
        self.lire, self.phonemes = AutoProcessor.from_pretrained(PHONEMES), AutoModelForCTC.from_pretrained(PHONEMES).eval()
        self.naturel = ConvTransformerSQAModel().eval()

    @staticmethod
    def attendu(textes):
        from phonemizer import phonemize
        return dict(zip(textes, phonemize(list(textes), language="fr-fr", backend="espeak", strip=True))) if textes else {}

    def __call__(self, chemin, texte, attendu, tete):
        import parselmouth
        import pyloudnorm
        son = lambda sr: np.frombuffer(subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", chemin, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
                                                      capture_output=True, check=True).stdout, np.float32)
        x, y = son(24000).astype(float), son(16000)
        blanc = np.zeros(3200, np.float32)
        z = np.concatenate([blanc, y / np.abs(y).max() * 0.6, blanc])
        with self.torch.no_grad():
            dit = self.lire.batch_decode(self.phonemes(self.lire(z, sampling_rate=16000, return_tensors="pt").input_values).logits.argmax(-1))[0]
            z = np.concatenate([blanc, y, np.zeros(max(0, 24000 - len(y)), np.float32)])  # un mot seul est trop court pour ce modèle
            naturel = float(self.naturel(self.torch.tensor(z)[None]))
        a, b = commune(attendu), commune(dit)
        ecarts = [(a[i:j], b[k:m]) for op, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != "equal"]
        fautes = sum(poids(i, k) for i, k in ecarts)
        parle = parselmouth.Sound(x, 24000)
        hauteurs = parle.to_pitch_ac(time_step=0.01, pitch_floor=75, pitch_ceiling=400)
        f = hauteurs.selected_array["frequency"]
        # la clarté ne se juge que là où la voix chante : sur le mot entier, « Planche » paraîtrait voilée à cause de son « ch »
        h = parle.to_harmonicity_cc(time_step=0.01, minimum_pitch=75)
        clarte = np.interp(hauteurs.xs()[f > 0], h.xs(), np.maximum(h.values[0], -20))
        f = f[f > 0]
        e = V.niveau_db(x, 24000)
        fort = np.percentile(np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")), 95)
        parole = x[int(max(0, tete - 0.02) * 24000):]
        return {
            "fautes": round(fautes, 1), "ecarts": ecarts, "dit": dit, "naturel": round(naturel, 2),
            "debit": round(len(texte) / (len(x) / 24000 - tete), 1),
            "hauteur": round(float(12 * np.log2(np.median(f) / HAUTEUR)), 1) if len(f) else 9,     # demi-tons
            "envol": round(float(12 * np.log2(np.percentile(f, 95) / np.median(f))), 1) if len(f) else 9,
            "lufs": round(float(pyloudnorm.Meter(24000).integrated_loudness(np.tile(parole, int(np.ceil(72000 / len(parole)))))), 1),
            "clarte": round(float(np.median(clarte)), 1) if len(clarte) else 0,
            "fin": round(float(20 * np.log10(np.sqrt((x[-2640:-1440] ** 2).mean()) / fort + 1e-9)), 1),   # de 110 à 60 ms avant la fin
            "traine": round((len(e) - np.where(e > -32)[0][-1]) / 100, 2),
        }


def note(m, texte):
    """Du naturel prédit (de 1 à 5), moins ce qui gêne : un son faux compte plus que tout."""
    vite = max(0, m["debit"] - 16.5) if len(texte) >= 20 else 0
    return (m["naturel"] - 0.8 * m["fautes"] - 0.3 * vite - 0.2 * max(0, abs(m["hauteur"]) - 1) - 0.15 * max(0, m["envol"] - 5) - max(0, m["traine"] - 0.2)
            - 0.12 * max(0, VOILEE + 3 - m["clarte"]) - 0.06 * max(0, m["fin"] + 14))


def soupcons(m, texte):
    """Ce qui mérite une autre prise, en clair."""
    return [mot for mot, vrai in (("son douteux", m["fautes"] >= 0.5), ("voilée", m["clarte"] < VOILEE), ("trop vite", len(texte) >= 20 and m["debit"] > 17),
                                  ("trop haute", m["hauteur"] > 2), ("trop basse", m["hauteur"] < -2), ("écourtée", m["fin"] > -10)) if vrai]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--liste", help="écrit les phrases à reprendre dans ce fichier")
    p.add_argument("--prises", help="dossier rempli par voix.py --prises")
    p.add_argument("--seuil", type=float, default=2.7, help="note sous laquelle une phrase est à reprendre, même sans son douteux")
    p.add_argument("--autres", type=int, default=0, metavar="N", help="avec --prises : garde aussi les N prises suivantes, que l'app dira en alternance")
    p.add_argument("--gain", type=float, default=0.25, help="ce qu'une prise doit gagner pour remplacer la phrase livrée")
    o = p.parse_args()
    corrections, reglages = V.lire("audio", "voix", "corrections.json", defaut={}), V.lire("audio", "voix", "reglages.json")
    livrees = {e["texte"]: e for e in V.lire("audio", "voix", "index.json").values()}
    lu = lambda t: corrections.get(t, {}).get("dire") or t
    mesure = Mesure()

    if not o.prises:
        attendus, r = mesure.attendu([lu(t) for t in livrees]), {}
        for t, e in livrees.items():
            r[t] = m = mesure(os.path.join(V.VOIX, e["f"]), t, attendus[lu(t)], e["tete"])
            m["note"] = round(note(m, t), 2)
        faibles = sorted((t for t in r if r[t]["note"] < o.seuil or soupcons(r[t], t)), key=lambda t: r[t]["note"])
        for t in faibles:
            m = r[t]
            print(f"{m['note']:5.2f}  {t[:70]:70s} naturel {m['naturel']}  clarté {m['clarte']}  débit {m['debit']}  hauteur {m['hauteur']:+}  fin {m['fin']}  "
                  f"{', '.join(soupcons(m, t))}  {m['ecarts'] or ''}")
        print(f"{len(faibles)} à reprendre sur {len(r)} ; note médiane {np.median([m['note'] for m in r.values()]):.2f}")
        if o.liste:
            with open(o.liste, "w", encoding="utf-8") as f:
                json.dump(faibles, f, ensure_ascii=False, indent=1)
        return

    with open(os.path.join(o.prises, "prises.json"), encoding="utf-8") as f:
        prises = json.load(f)
    par_texte = {}
    for k in prises:
        par_texte.setdefault(k["texte"], []).append(k)
    attendus, tetes, change, ajout = mesure.attendu([lu(t) for t in par_texte]), {}, 0, 0

    def livrer(t, k, prise):
        """Range la prise brute et pose le fichier traité, sous les noms que voix.py leur donnera."""
        import soundfile as sf
        nom = V.fichier(t, reglages, prise)
        V.garder(*sf.read(os.path.join(o.prises, k["brute"])), V.brute(t, reglages, prise))
        V.ecrire(*sf.read(os.path.join(o.prises, k["f"])), os.path.join(V.VOIX, nom), reglages["traitement"])
        tetes[nom] = round(k["tete"], 2)
        return nom

    for t, ks in par_texte.items():
        e = livrees.get(t)
        avant = mesure(os.path.join(V.VOIX, e["f"]), t, attendus[lu(t)], e["tete"]) if e else None
        for k in ks:
            k["m"] = mesure(os.path.join(o.prises, k["f"]), t, attendus[lu(t)], k["tete"])
            k["note"] = note(k["m"], t)
        ks.sort(key=lambda k: -k["note"])
        n0, n1 = note(avant, t) if avant else -9, ks[0]["note"]
        mieux = n1 >= n0 + o.gain
        resume = lambda m: f"naturel {m['naturel']} clarté {m['clarte']} débit {m['debit']} hauteur {m['hauteur']:+} fin {m['fin']} {', '.join(soupcons(m, t))} {m['ecarts'] or ''}"
        print(f"{'+' if mieux else '='} {n0:5.2f} -> {n1:5.2f}  {t[:60]}\n      avant : {resume(avant) if avant else 'rien'}\n      prise : {resume(ks[0]['m'])}", flush=True)
        if mieux:
            change += 1
            corrections[t] = {**corrections.get(t, {}), "graine": ks[0]["graine"]}
            nom = livrer(t, ks[0], V.prises(t, corrections)[0])
            if e and e["f"] != nom:
                os.remove(os.path.join(V.VOIX, e["f"]))
        if o.autres:
            # aussi bonnes, ou presque, que la principale : la même personne, un autre jour
            bonnes = [k for k in ks[mieux:] if k["note"] >= max(n0, n1 if mieux else n0) - 0.4 and not soupcons(k["m"], t)][: o.autres]
            corrections[t] = {**corrections.get(t, {}), "autres": [k["graine"] for k in bonnes]}
            for k, prise in zip(bonnes, V.prises(t, corrections)[1:]):
                livrer(t, k, prise)
                print(f"      en alternance : {resume(k['m'])}")
            ajout += len(bonnes)
    with open(os.path.join(V.VOIX, "corrections.json"), "w", encoding="utf-8") as f:
        json.dump(dict(sorted(corrections.items())), f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(os.path.join(V.VOIX, ".tetes-prises.json"), "w", encoding="utf-8") as f:
        json.dump(tetes, f)
    print(f"{change} phrases remplacées sur {len(par_texte)}, {ajout} prises en alternance. Relancer voix.py --index.")


if __name__ == "__main__":
    sys.exit(main())
