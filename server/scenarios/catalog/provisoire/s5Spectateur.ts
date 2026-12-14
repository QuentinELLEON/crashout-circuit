/**
 * S5 · Le spectateur seul : démonstration complète vue depuis l'écran du public, tous les rôles joués par des acteurs simulés.
 * Le spectateur rejoint, réagit, puis regarde chaque bonus (boost, lance-pierre, encre vue du poste du pilote), une panne réparée et une pause.
 * Les vues de la caméra (réalisateur, plan, POV, poursuite) se changent librement : le serveur ne les connaît pas, elles restent des conseils.
 * Liens : client-spectator/, server/scenarios/catalog/n8PublicAnimateur.ts, e1Evaluation.ts, n10Encre.ts.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';
import { E1 } from '../e1Evaluation.js';
import { N10 } from '../n10Encre.js';
import { N8 } from '../n8PublicAnimateur.js';
import { pick } from './pickSteps.js';

const CAMERAS = 'Essayez les caméras : réalisateur, plan, POV d’une voiture, poursuite.';

export const S5: ScenarioDefinition = {
  id: 'S5',
  title: 'Le spectateur seul : démo complète',
  summary: 'Un spectateur rejoint et réagit, puis regarde tout ce que le jeu peut montrer : boost, lance-pierre, encre, panne réparée, pause.',
  durationMin: 8,
  devices: ['spectateur', 'table'],
  notion: 'Public sans commande de jeu, lisibilité d’une partie pour un tiers, réactions du public',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 's5-arrivee', title: 'Le spectateur rejoint la course', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Un spectateur rejoint la course : continuez à jouer.', copilot: 'Un spectateur rejoint la course : continuez à jouer.', hint: CAMERAS },
      needs: [{ event: 'spectatorJoined', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'spectatorJoined', afterMs: 2000 }],
      aid: ['Le public peut suivre la course.', 'Le lien spectateur est affiché sur la table et dans /admin.', 'Ouvrez le lien spectateur sur un téléphone ou un ordinateur.'],
      observe: ['Le spectateur comprend-il qui est qui sans explication ?', 'Quelle caméra choisit-il en premier ?'],
    },
    {
      id: 's5-reaction', title: 'Le spectateur réagit', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Une émoticône du public apparaît.', copilot: 'Une émoticône du public apparaît.', hint: 'Les réactions du public s’affichent sur la table et chez les joueurs.' },
      needs: [{ event: 'emote', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'emote', afterMs: 2000 }],
      aid: ['Le spectateur peut réagir.', 'Les émoticônes sont sous la vue du spectateur.', 'Touchez une émoticône.'],
      observe: ['Les joueurs remarquent-ils l’émoticône ?'],
    },
    ...pick(E1, ['e1-boost', 'e1-lance']),
    ...pick(N10, ['n10-ramasse', 'n10-lance']),
    ...pick(E1, ['e1-reparation']),
    ...pick(N8, ['n8-pause']),
  ],
};
