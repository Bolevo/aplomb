"""Voix de l'app : dit tout ce qui doit être dit, et seulement ce qui a changé.

    python audio/outils/voix/voix.py                    génère ce qui manque, met l'index à jour
    python audio/outils/voix/voix.py --traiter          refait les fichiers qui ont leur prise brute, sans rien générer
    python audio/outils/voix/voix.py --etat             dit ce qui manque, sans rien générer
    python audio/outils/voix/voix.py --essai "Phrase."  écrit essai.mp3, pour écouter une formulation

Les textes viennent d'exercices/donnees (exercices.json, en-attente.json) et d'app/paroles.json : c'est là qu'on les
corrige. Deux textes identiques partagent le même fichier. Le nom du fichier contient l'empreinte
du texte et des réglages : si l'un change, le nom change, et l'ancien fichier est supprimé.

Deux étapes séparées. La synthèse, longue, donne une prise brute, gardée hors du dépôt (VOIX_BRUTES, ou audio/voix/brutes) :
elle ne dépend que de ce qui est dit et de la voix. Le traitement, bref, en tire le fichier livré : changer un niveau ou
une marge ne refait donc que lui. Les brutes sont la seule façon de retrouver une prise : avec la même graine, un autre
processeur ou un autre lot en donne une autre.

audio/voix/reglages.json   la voix (modèle, son de référence) et le traitement
audio/voix/corrections.json   { "Texte exact": { "dire": "graphie à prononcer", "graine": 3, "entendu": "homophone admis",
                              "autres": [7, 12] } } : `graine` désigne la prise retenue, `autres` celles que l'app dit en alternance
"""
import argparse
import difflib
import glob
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import unicodedata

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, "..", "..", ".."))
VOIX = os.path.join(RACINE, "audio", "voix")
BRUTES = os.environ.get("VOIX_BRUTES") or os.path.join(VOIX, "brutes")
ESSAIS = 4
SIGNES_MAX = 17.5       # par seconde, après ralentissement


def lire(*chemin, defaut=None):
    p = os.path.join(RACINE, *chemin)
    if defaut is not None and not os.path.exists(p):
        return defaut
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def fiches():
    """Les exercices, puis ceux dont le mouvement n'est pas encore prêt : leur voix les attendra."""
    fs = [lire("exercices", "donnees", f, defaut=[]) for f in ("exercices.json", "en-attente.json")]
    return [e for f in fs for e in sorted(f, key=lambda e: e.get("lot", 9))]


def textes():
    """{clé: texte}, dans l'ordre où il est utile de les générer (lot 1 d'abord)."""
    t = {f"app.{k}": v for k, v in lire("app", "paroles.json", defaut={}).items() if isinstance(v, str)}
    for e in fiches():
        i, p = e["id"], e["paroles"]
        t[f"{i}.nom"] = e["nom"]
        t[f"{i}.position"] = p["position"]
        t[f"{i}.action"] = p["action"]
        t.update({f"{i}.conseil.{k}": c for k, c in enumerate(p.get("conseils", []))})
        t.update({f"{i}.phase.{f['id']}": f["dire"] for f in e["phases"] if f.get("dire")})
        t.update({f"{i}.avec.{k}": x for k, x in (e.get("accessoires") or {}).items()})
    return t


def slug(texte):
    sans_accent = unicodedata.normalize("NFD", texte.lower().replace("œ", "oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sans_accent).strip("-")[:36].strip("-")


def empreinte(*quoi):
    return hashlib.sha256(json.dumps(quoi, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def prises(texte, corrections):
    """La correction de chaque prise à livrer pour ce texte : la principale, puis les autres."""
    c = dict(corrections.get(texte, {}))
    autres = c.pop("autres", [])
    return [c or None] + [{**c, "graine": g} for g in autres]


def fichier(texte, reglages, prise):
    return f"{slug(texte)}-{empreinte(texte, prise, reglages['voix'], reglages['traitement'])[:7]}.mp3"


def brute(texte, reglages, prise):
    """Le son tel que le modèle l'a rendu. Il ne dépend ni de l'orthographe affichée, ni du traitement."""
    prise = prise or {}
    return os.path.join(BRUTES, f"{slug(texte)}-{empreinte(prise.get('dire') or texte, prise.get('graine', 0), reglages['voix'])[:7]}.flac")


def a_dire(texte, corrections):
    """Ce que le modèle lit : ponctuation simple, et un point final qui pose la phrase."""
    t = corrections.get(texte, {}).get("dire") or texte
    t = t.replace("’", "'").replace("\u00a0", " ").replace("…", ".").strip()
    return t if t[-1] in ".!?" else t + "."


# --- Traitement du son --------------------------------------------------------------------------


def poser(x, sr, texte, tr):
    """Une consigne qui file est ramenée vers un débit calme, sans changer la hauteur ni passer sous `ralenti_min`.
    WSOLA (atempo) : à ces petits écarts, le naturel prédit ne bouge pas ; rubberband, lui, l'abîmait."""
    import numpy as np

    debit = len(texte) / (len(x) / sr)
    # les mots isolés se comptent mal en signes : même léger ralenti pour tous
    f = max(tr["ralenti_min"], min(1.0, tr["signes_s"] / debit)) if len(texte) >= 14 else tr["ralenti_mot"]
    if f > 0.985:
        return x
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", f"atempo={f:.4f}",
                        "-f", "f32le", "-"], input=np.asarray(x, dtype=np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(float)


def niveau_db(x, sr):
    """Niveau par centième de seconde, par rapport à la voix (son 95e centile)."""
    import numpy as np
    pas = sr // 100
    e = np.sqrt(np.convolve(np.asarray(x, dtype=float) ** 2, np.ones(2 * pas) / (2 * pas), "same"))[::pas]
    return 20 * np.log10(e / np.percentile(e, 95) + 1e-9)


def premier_mot(x, sr, e, seuil, texte=""):
    """Instant (en centièmes) où commence le premier mot : première voyelle, moins la consonne qui la précède."""
    import numpy as np
    # « Squat », « Stabilisez » : la bouche se ferme entre le s et la voyelle, et ce court silence n'est pas un début
    ferme = 14 if re.match(r"s[ptckq]", simple(texte)) else 0
    n, k0, k1 = int(0.04 * sr), sr // 350, sr // 90
    for i in range(len(e)):
        z = x[i * sr // 100: i * sr // 100 + n]
        if e[i] < -22 or len(z) < n:
            continue
        z = z - z.mean()
        c = np.correlate(z, z, "full")[n - 1:]
        if c[k0:k1].max() > 0.62 * c[0]:
            j = i
            while j > 0 and i - j < 26 and e[j - 1] > seuil:
                j -= 1
            s = next((k for k in range(j - 1, max(0, j - ferme), -1) if e[k] > seuil), 0) if ferme else 0
            while s and s > 0 and j - s < 34 and e[s] > seuil:
                s -= 1
                if e[s] <= seuil:
                    return s + 1
            return j
    return int(np.argmax(e > seuil))


def nettoyer(x, sr, tr, texte="", respirations=()):
    """Rogne les blancs, pose le débit, met au niveau. Aucune compression : la voix garde ses nuances.
    Une consigne longue commence par une respiration : la sienne si la voix l'a prise, sinon une autre de la même voix.
    Un repère court (« Soufflez. ») commence net, il tombe sur un temps. Rend le son et la durée avant le premier mot."""
    import numpy as np
    import pyloudnorm
    from scipy.signal import butter, sosfiltfilt

    x = sosfiltfilt(butter(2, 70, "high", fs=sr, output="sos"), np.asarray(x, dtype=float))
    e = niveau_db(x, sr)
    mot = premier_mot(x, sr, e, tr["seuil_db"], texte)
    a = max(0, mot * sr // 100 - int(tr["avant"] * sr))
    dernier = int(np.where(e > tr["seuil_db"])[0][-1] / 100 * sr)
    b = min(len(x), dernier + int(tr["apres"] * sr))
    y = poser(x[a:b], sr, texte, tr).copy() if texte else x[a:b].copy()
    f = int(0.008 * sr)
    # le modèle s'arrête parfois juste après la dernière voyelle : le fondu ne doit pas mordre dessus
    g = int(np.clip(b - dernier, f, 0.05 * sr))
    y[:f] *= np.linspace(0, 1, f)
    y[-g:] *= np.linspace(1, 0, g) ** 2
    tete = tr["avant"]
    if len(texte) >= tr["souffle_signes"] and len(respirations):
        avant = np.where(e[max(0, mot - 95): mot] > -56)[0]
        if len(avant) > 22 and e[max(0, mot - 95): mot].max() < -20:
            d = max(0, mot - 95) + avant[0]
            s = x[max(0, d * sr // 100 - f): a + f].copy()
        else:
            s = respirations[int(hashlib.sha256(texte.encode()).hexdigest(), 16) % len(respirations)].copy()
        fort = np.sqrt(np.convolve(s ** 2, np.ones(sr // 20) / (sr // 20), "same")).max()
        voix = np.percentile(np.sqrt(np.convolve(y ** 2, np.ones(sr // 50) / (sr // 50), "same")), 95)
        s *= min(4, voix * 10 ** (tr["souffle_db"] / 20) / (fort + 1e-9))
        m = min(len(s) // 3, int(0.09 * sr))
        s[:m] *= np.sin(np.linspace(0, np.pi / 2, m)) ** 2
        s[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
        tete += len(s) / sr + 0.03
        y = np.concatenate([s, np.zeros(int(0.03 * sr)), y])
    repete = np.tile(y, int(np.ceil(3 * sr / len(y))))              # un mot seul est trop court pour l'appareil
    y *= 10 ** ((tr["lufs"] - pyloudnorm.Meter(sr).integrated_loudness(repete)) / 20)
    return y * min(1, 10 ** (tr["crete_db"] / 20) / np.abs(y).max()), tete


def duree(chemin):
    """Durée du son décodé : celle qu'un MP3 annonce compte aussi son blanc de tête."""
    pcm = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", chemin, "-f", "s16le", "-ac", "1", "-ar", "24000", "-"], capture_output=True, check=True).stdout
    return len(pcm) / 2 / 24000


def garder(x, sr, chemin):
    """Range une prise brute retenue."""
    import soundfile as sf
    os.makedirs(BRUTES, exist_ok=True)
    sf.write(chemin, x, sr, subtype="PCM_16")


def respirations():
    """Inspirations de la voix elle-même, relevées dans ses propres pauses (reference/souffles)."""
    import soundfile as sf
    d = os.path.join(VOIX, "reference", "souffles")
    return [sf.read(os.path.join(d, f))[0] for f in sorted(os.listdir(d)) if f.endswith(".wav")] if os.path.isdir(d) else []


def ecrire(x, sr, chemin, tr):
    import soundfile as sf

    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        sf.write(f.name, x, sr, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f.name, "-map_metadata", "-1", "-ac", "1", "-ar", "24000",
                        "-c:a", "libmp3lame", "-b:a", tr["debit"], chemin], check=True)


# --- Contrôle -----------------------------------------------------------------------------------


def simple(t):
    t = t.lower().replace("’", "'").replace("œ", "oe")
    return re.sub(r"[^a-zàâäéèêëîïôöùûüç0-9]+", " ", t).strip()


def oreille(t):
    """Le texte tel qu'il s'entend : un pluriel ou un participe muet n'est pas une faute de la voix."""
    mots = [re.sub(r"(ées|ée|és|er|ez)$", "é", m) if len(m) > 3 else m for m in simple(t).split()]
    return "".join(re.sub(r"(es|e|s|x|t)$", "", m) if len(m) > 3 else m for m in mots)


def syllabes(t):
    return max(1, len(re.findall(r"[aeiouyàâäéèêëîïôöùûü]+", re.sub(r"(es|e|ent)\b", "", simple(t))) or [1]))


class Controle:
    """Un second modèle réécoute chaque phrase et l'écrit : si le texte diffère, on recommence."""

    def __init__(self):
        from faster_whisper import WhisperModel
        self.m = WhisperModel("mobiuslabsgmbh/faster-whisper-large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("OMP_NUM_THREADS", 4)))

    def _ecouter(self, x):
        seg, _ = self.m.transcribe(x.astype("float32"), language="fr", beam_size=1, condition_on_previous_text=False, word_timestamps=True)
        return [w for s in seg for w in s.words]

    def __call__(self, sons, sr, textes):
        """Note chaque son. L'écoute coûte autant pour une seconde que pour trente : on enchaîne les phrases."""
        import numpy as np
        from scipy.signal import resample_poly
        blanc, y = np.zeros(16000), [resample_poly(x, 16000, sr) for x in sons]
        y = [v / (np.abs(v).max() + 1e-9) * 0.6 for v in y]
        entendus, debut = [""] * len(y), 0
        while debut < len(y):
            fin, n = debut, 16000
            while fin < len(y) and (fin == debut or n + len(y[fin]) + 16000 < 29 * 16000):
                n += len(y[fin]) + 16000
                fin += 1
            bornes, t = [], 1.0
            for v in y[debut:fin]:
                bornes.append((t - 0.5, t + len(v) / 16000 + 0.5))
                t += len(v) / 16000 + 1.0
            for w in self._ecouter(np.concatenate([blanc] + [z for v in y[debut:fin] for z in (v, blanc)])):
                m = (w.start + w.end) / 2
                for k, (i, j) in enumerate(bornes):
                    if i <= m < j:
                        entendus[debut + k] += w.word
            debut = fin
        notes = [self._noter(e, x, sr, t) for e, x, t in zip(entendus, sons, textes)]
        for k, n in enumerate(notes):                 # doute : on réécoute la phrase seule avant de la rejeter
            if n[0] < 0.97 and len(sons) > 1:
                seule = "".join(w.word for w in self._ecouter(np.concatenate([blanc, y[k], blanc])))
                notes[k] = max(n, self._noter(seule, sons[k], sr, textes[k]))
        return notes

    @staticmethod
    def _noter(entendu, x, sr, textes):
        """textes : les graphies acceptées (celle qu'on lit à l'écran, celle qu'on fait dire)."""
        accord = max(difflib.SequenceMatcher(None, oreille(entendu), oreille(t)).ratio() for t in textes)
        debit = max(map(syllabes, textes)) / (len(x) / sr)
        # un mot seul s'allonge ; au-delà, un débit hors de ces bornes trahit un blanc ou une phrase avalée
        malus = 0 if 1.3 <= debit <= 6.5 else 0.15
        return accord - malus, entendu.strip(), debit


# --- Synthèse -----------------------------------------------------------------------------------


class Voix:
    def __init__(self, reglages):
        import torch
        from huggingface_hub import snapshot_download
        from qwen_tts import Qwen3TTSModel
        self.torch, self.r = torch, reglages["voix"]
        carte = torch.cuda.is_available()
        # la demi-précision va deux fois plus vite là où le processeur la connaît, deux fois moins ailleurs, où il l'imite
        demi = carte or getattr(torch.cpu, "_is_avx512_bf16_supported", lambda: True)()
        try:                                          # déjà téléchargé : on ne redemande rien au réseau
            modele = snapshot_download(self.r["modele"], local_files_only=True)
        except Exception:
            modele = self.r["modele"]
        self.m = Qwen3TTSModel.from_pretrained(modele, device_map="cuda:0" if carte else "cpu", dtype=torch.bfloat16 if demi else torch.float32)
        self.invite = self.m.create_voice_clone_prompt(ref_audio=os.path.join(VOIX, self.r["reference"]), ref_text=self.r["reference_texte"])
        self._decoder_moins()

    def _decoder_moins(self):
        """La bibliothèque redécode tout le son de référence devant chaque phrase, puis le jette. On n'en garde que
        deux secondes, de quoi lancer le décodeur, et on remplace le reste par du silence qu'elle jettera aussi."""
        import numpy as np
        codec = self.m.model.speech_tokenizer
        decoder, saut = codec.decode, max(0, self.invite[0].ref_code.shape[0] - 25)

        def decode(codes, *a, **k):
            sons, sr = decoder([{"audio_codes": c["audio_codes"][saut:]} for c in codes], *a, **k)
            pas = round(sr / 12.5)
            return [np.concatenate([np.zeros(saut * pas, dtype=np.float32), np.asarray(s)]) for s in sons], sr

        codec.decode = decode

    def __call__(self, phrases, graine):
        self.torch.manual_seed(graine)
        # 12,5 pas par seconde : sans plafond, un mot seul peut entraîner le modèle dans un long silence
        plafond = int(12.5 * (1.9 + max(map(len, phrases)) / 10))
        sons, sr = self.m.generate_voice_clone(text=phrases, language=["French"] * len(phrases),
                                               voice_clone_prompt=self.invite, max_new_tokens=plafond, **self.r["tirage"])
        return sons, sr


def plusieurs(liste, n, lot, dossier, reglages, corrections):
    """Plusieurs prises de quelques phrases, pour choisir ensuite la meilleure (controler.py --prises)."""
    import soundfile as sf
    os.makedirs(dossier, exist_ok=True)
    registre = os.path.join(dossier, "prises.json")
    faites = lire(os.path.abspath(registre), defaut=[])
    # une graine ne désigne qu'une prise : on part au-dessus de toutes celles qui ont servi
    deja = [k["graine"] for k in faites] + [g for c in corrections.values() for g in [c.get("graine", 0), *c.get("autres", [])]]
    premiere = max(deja, default=100) + 1
    voix, inspire, liste = Voix(reglages), respirations(), sorted(liste, key=len)
    for graine in range(premiere, premiere + n):
        for k in range(0, len(liste), lot):
            paquet = liste[k: k + lot]
            sons, sr = voix([a_dire(x, corrections) for x in paquet], graine)
            for x, son in zip(paquet, sons):
                y, tete = nettoyer(son, sr, reglages["traitement"], x, inspire)
                nom = f"{len(faites):04d}"
                sf.write(os.path.join(dossier, nom + ".flac"), son, sr, subtype="PCM_16")
                sf.write(os.path.join(dossier, nom + ".wav"), y, sr)
                faites.append({"texte": x, "graine": graine, "f": nom + ".wav", "brute": nom + ".flac", "tete": tete})
            with open(registre, "w", encoding="utf-8") as f:
                json.dump(faites, f, ensure_ascii=False, indent=0)
            print(f"prise {graine - premiere + 1}/{n}, {k + len(paquet)}/{len(liste)}", flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--etat", action="store_true")
    p.add_argument("--index", action="store_true", help="met l'index à jour avec ce qui existe, sans rien générer")
    p.add_argument("--traiter", action="store_true", help="refait depuis leurs prises brutes tous les fichiers qui en ont, sans rien générer")
    p.add_argument("--essai")
    p.add_argument("--lot", type=int, default=24, help="phrases générées ensemble")
    p.add_argument("--part", default="0/1", help="i/n : se partager le travail entre n processus")
    p.add_argument("--prises", type=int, metavar="N", help="N prises de chaque phrase de --liste, dans --dossier, sans toucher aux phrases livrées")
    p.add_argument("--liste", help="fichier JSON, une liste de textes (voir controler.py --liste)")
    p.add_argument("--dossier", default="prises")
    p.add_argument("--minutes", type=float, default=1e9, help="s'arrête proprement après ce temps ; relancer reprend")
    o = p.parse_args()
    reglages, corrections = lire("audio", "voix", "reglages.json"), lire("audio", "voix", "corrections.json", defaut={})
    tr = reglages["traitement"]

    if o.essai:
        sons, sr = Voix(reglages)([a_dire(o.essai, corrections)], 1)
        ecrire(nettoyer(sons[0], sr, tr, o.essai, respirations())[0], sr, "essai.mp3", tr)
        return print("essai.mp3")

    if o.prises:
        return plusieurs(lire(os.path.abspath(o.liste)), o.prises, o.lot, o.dossier, reglages, corrections)

    t = textes()
    livrer = {x: prises(x, corrections) for x in dict.fromkeys(t.values())}                  # texte -> ses prises
    fichiers = {(x, k): fichier(x, reglages, c) for x, l in livrer.items() for k, c in enumerate(l)}
    present = lambda f: os.path.exists(os.path.join(VOIX, f))
    a_brute = lambda x, k: os.path.exists(brute(x, reglages, livrer[x][k]))
    i, n = map(int, o.part.split("/"))
    a_traiter = [q for q, f in fichiers.items() if a_brute(*q) and (o.traiter or not present(f))]
    manque = [x for x in livrer if not present(fichiers[x, 0]) and not a_brute(x, 0)]
    manque = [x for k, x in enumerate(manque) if k % n == i]
    perdues = [x for (x, k), f in fichiers.items() if k and not present(f) and not a_brute(x, k)]
    print(f"{len(t)} clés, {len(livrer)} textes, {len(a_traiter)} fichiers à tirer de leur prise brute, {len(manque)} textes à générer", flush=True)
    if perdues:
        print(f"prises en alternance introuvables, à refaire avec --prises et controler.py --autres : {', '.join(perdues)}")
    if o.etat:
        return print("\n".join(manque))

    # durée avant le premier mot de chaque fichier : reprise de l'index, complétée au fil de la génération
    memoire = os.path.join(VOIX, f".tetes-{i}.json")
    tetes = {e["f"]: e["tete"] for e in lire("audio", "voix", "index.json", defaut={}).values() if "tete" in e}
    for f in glob.glob(os.path.join(VOIX, ".tetes-*.json")):
        with open(f, encoding="utf-8") as g:
            tetes.update(json.load(g))

    inspire = respirations()
    if i == 0 and not o.index:
        import soundfile as sf
        for x, k in a_traiter:
            son, tete = nettoyer(*sf.read(brute(x, reglages, livrer[x][k])), tr, x, inspire)
            ecrire(son, 24000, os.path.join(VOIX, fichiers[x, k]), tr)
            tetes[fichiers[x, k]] = round(tete, 2)

    if manque and not o.index and not o.traiter:
        fin = time.time() + o.minutes * 60
        voix, controle = Voix(reglages), Controle()
        # l'app et le lot 1 d'abord ; dans chaque groupe, des phrases de longueur voisine, bien plus rapides ensemble
        lots = {e["id"]: e.get("lot", 9) for e in fiches()}
        rang = {}
        for cle, x in t.items():
            rang[x] = min(rang.get(x, 9), lots.get(cle.split(".")[0], 1))
        manque.sort(key=lambda x: (rang[x] > 1, len(x)))
        meilleur = {}
        for essai in range(ESSAIS):                   # les phrases ratées sont reprises ensemble, avec une autre graine
            rate = []
            for k in range(0, len(manque), o.lot):
                paquet = manque[k: k + o.lot]
                if time.time() > fin:
                    break
                debut = time.time()
                sons, sr = voix([a_dire(x, corrections) for x in paquet],
                                1000 * essai + sum(corrections.get(x, {}).get("graine", 0) for x in paquet) + len(paquet))
                poses = [nettoyer(son, sr, tr, x, inspire) for x, son in zip(paquet, sons)]
                brutes, sons = sons, [son for son, _ in poses]
                calcul = time.time() - debut
                notes = controle(sons, sr, [{x, corrections.get(x, {}).get("dire") or x, corrections.get(x, {}).get("entendu") or x} for x in paquet])
                for x, brut, (son, tete), (note, entendu, debit) in zip(paquet, brutes, poses, notes):
                    if len(x) >= 20 and len(x) / (len(son) / sr - tete) > SIGNES_MAX:
                        note -= 0.04                  # trop vite, même ralentie : on tente une autre prise
                    if x not in meilleur or note > meilleur[x][0]:
                        meilleur[x] = (note, entendu, debit)
                        garder(brut, sr, brute(x, reglages, livrer[x][0]))
                        ecrire(son, sr, os.path.join(VOIX, fichiers[x, 0]), tr)
                        tetes[fichiers[x, 0]] = round(tete, 2)
                    if meilleur[x][0] < 0.97:
                        rate.append(x)
                with open(memoire, "w", encoding="utf-8") as f:
                    json.dump(tetes, f)
                print(f"essai {essai + 1}, {k + len(paquet)}/{len(manque)} : {sum(len(s) for s in sons) / sr:.0f} s de voix en {calcul:.0f} s, "
                      f"contrôle {time.time() - debut - calcul:.0f} s, {len(rate)} à reprendre", flush=True)
            manque = sorted(rate, key=len)
        for x, (note, entendu, debit) in meilleur.items():
            if note < 0.97:
                print(f"?? {note:.2f}  {x}  [entendu : {entendu}]")


    # l'index ne cite que ce qui existe ; les fichiers que plus rien ne cite s'en vont
    index, durees = {}, {}
    for cle, x in t.items():
        l = []
        for k in range(len(livrer[x])):
            f = fichiers[x, k]
            if present(f):
                if f not in durees:
                    durees[f] = round(duree(os.path.join(VOIX, f)), 2)
                l.append({"s": durees[f], "tete": tetes.get(f, tr["avant"]), "f": f})
        if l:
            index[cle] = {"texte": x, **l[0], **({"autres": l[1:]} if l[1:] else {})}
    with open(os.path.join(VOIX, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=0)
    if n == 1 and not o.index:
        for f in os.listdir(VOIX):
            if f.endswith(".mp3") and f not in fichiers.values():
                os.remove(os.path.join(VOIX, f))
    print(f"index : {len(index)} clés sur {len(t)}")


if __name__ == "__main__":
    sys.exit(main())
