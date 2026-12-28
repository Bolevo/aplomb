// A handful of exercises for the app's own tests, which must not depend on what exercices/ contains.
import type { Exercice, Phase } from '../src/contrat';

const tenue = (id: string): Phase[] => [{ id: 'tenir', s: 30, tenue: true, dire: id }];
const ex = (id: string, nom: string, position: string, action: string, conseils: string[], phases: Phase[], bilateral = false, materiel: string[] = []): Exercice => ({
  id,
  nom,
  paroles: { position, action, conseils },
  detail: { but: 'bouger mieux.', eviter: 'forcer.', plusFacile: 'réduisez l’amplitude.', plusDur: 'ralentissez la descente.' },
  phases,
  bilateral,
  materiel,
  option: [],
  lignee: id,
  rang: 0,
});

const LISTE: Exercice[] = [
  ex('chat-vache', 'Chat-vache', 'À quatre pattes, mains sous les épaules, genoux sous les hanches.', 'Inspirez en creusant le dos, expirez en l’arrondissant.', ['Bougez vertèbre par vertèbre.', 'Repoussez le sol.'], [
    { id: 'creuser', s: 4, souffle: 'inspire', dire: 'Creusez' },
    { id: 'arrondir', s: 4, souffle: 'expire', dire: 'Arrondissez' },
  ]),
  ex('planche', 'Planche', 'Sur les avant-bras, coudes sous les épaules, pointes de pieds au sol.', 'Montez le bassin en ligne et tenez.', ['Rentrez les côtes.', 'Serrez les fessiers.', 'Continuez de respirer.'], tenue('Tenez')),
  ex('pince', 'Pince assise', 'Assis, jambes tendues devant vous.', 'Basculez le bassin et laissez venir le buste.', ['Relâchez la nuque.', 'Gardez le dos long.'], tenue('Tenez')),
  ex('fente', 'Fente basse', 'Un pied devant, genou arrière au sol.', 'Avancez le bassin, levez les bras.', ['Bassin sous vous.', 'Grandissez-vous.'], tenue('Tenez'), true),
];
export const EXERCICES = Object.fromEntries(LISTE.map((e) => [e.id, e]));
