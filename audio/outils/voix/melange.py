"""Voix à mi-chemin entre deux autres.

    python audio/outils/voix/melange.py voix-a.wav voix-c.wav 0.5 --prises 8 --vers dossier

Le modèle résume un timbre en un vecteur : on prend le point situé entre les deux, et on fait lire le texte de
référence avec ce seul timbre. Chaque prise est un peu différente ; on garde la plus nette (attaque sans rudesse,
voyelles sans bruit dans l'aigu), puis on la désigne dans audio/voix/reglages.json.
"""
import argparse
import os
import sys
from dataclasses import replace

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voix import VOIX, Voix, lire  # noqa: E402


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("une", help="son de référence, dans audio/voix/reference/ ou chemin complet")
    p.add_argument("autre")
    p.add_argument("part", type=float, help="0 : la première, 1 : la seconde")
    p.add_argument("--prises", type=int, default=8)
    p.add_argument("--graine", type=int, default=11)
    p.add_argument("--vers", default=".")
    o = p.parse_args()
    import soundfile as sf

    reglages = lire("audio", "voix", "reglages.json")
    voix, texte = Voix(reglages), reglages["voix"]["reference_texte"]
    a, b = (voix.m.create_voice_clone_prompt(ref_audio=os.path.join(VOIX, "reference", f), ref_text=texte)[0] for f in (o.une, o.autre))
    entre = (1 - o.part) * a.ref_spk_embedding.float() + o.part * b.ref_spk_embedding.float()
    voix.torch.manual_seed(o.graine)
    del voix.m.model.speech_tokenizer.decode           # pas de son de référence à couper ici
    sons, sr = voix.m.generate_voice_clone(
        text=[texte] * o.prises, language=["French"] * o.prises, max_new_tokens=170, **reglages["voix"]["tirage"],
        voice_clone_prompt=[replace(a, ref_code=None, ref_spk_embedding=entre.to(a.ref_spk_embedding.dtype), x_vector_only_mode=True,
                                    icl_mode=False)] * o.prises)
    for k, x in enumerate(sons):
        sf.write(os.path.join(o.vers, f"melange-{o.part:g}-{o.graine}-{k}.wav"), x, sr)


if __name__ == "__main__":
    main()
