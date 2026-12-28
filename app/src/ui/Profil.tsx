// Who the person is: asked the first time the app is opened, and changed in the settings.
import { regler, reglages } from '../choix';
import { MINUTES, ROUTINES } from '../donnees/reglages';
import { panneau } from '../etat';
import { exercices } from '../modules';
import { bascule, Cartes, Choix } from './Choix';
import { nomDuType } from './textes';

const ZONES = exercices.ZONES.map((z) => [z.id, z.nom] as [string, string]);

export const resumeProfil = () => {
  const r = reglages.value;
  return [exercices.NIVEAUX.find((n) => n.id === r.niveau)?.nom, nomDuType(r.accent)].filter(Boolean).join(', ');
};

/** Everything has a usual choice already made: this is all there is to do, the first time. */
export function validerProfil() {
  regler({ profil: true });
  panneau.value = null;
}

export function Profil({ premier }: { premier?: boolean }) {
  const r = reglages.value;
  return (
    <div class="profil">
      <p class="etiquette">Où en êtes-vous ?</p>
      <Cartes nom="Où en êtes-vous ?" valeurs={exercices.NIVEAUX} choisi={(n) => n === r.niveau} choisir={(niveau) => regler({ niveau })} />
      <p class="etiquette">Ce que vous voulez faire</p>
      <Cartes nom="Ce que vous voulez faire" valeurs={ROUTINES} choisi={(a) => a === r.accent} choisir={(accent) => regler({ accent })} />
      <p class="etiquette">Minutes par jour</p>
      <Choix nom="Minutes par jour" large valeurs={MINUTES.map((m) => [m, String(m)] as [number, string])} choisi={(m) => m === r.minutes} choisir={(minutes) => regler({ minutes })} />
      <p class="etiquette">Vous avez</p>
      <Choix nom="Vous avez" plusieurs valeurs={exercices.MATERIEL.map((m) => [m.id, m.nom] as [string, string])} choisi={(m) => r.materiel.includes(m)} choisir={(m) => regler({ materiel: bascule(r.materiel, m) })} />
      <p class="etiquette">À ménager</p>
      <Choix nom="À ménager" plusieurs valeurs={ZONES} choisi={(z) => r.menager.includes(z)} choisir={(z) => regler({ menager: bascule(r.menager, z) })} />
      {premier && (
        <div class="valider">
          <button onClick={validerProfil}>Voir ma séance</button>
        </div>
      )}
    </div>
  );
}
