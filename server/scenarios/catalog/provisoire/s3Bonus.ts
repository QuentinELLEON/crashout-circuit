/**
 * S3 · Les bonus : un tour d'horizon des trois bonus du jeu, chacun ramassé, préparé par le copilote puis utilisé.
 * Les étapes sont reprises telles quelles de E1 (boost, lance-pierre) et de N10 (encre) : ce scénario ne redéfinit aucune règle.
 * Liens : server/scenarios/catalog/e1Evaluation.ts, server/scenarios/catalog/n10Encre.ts, server/rules/gameplay/.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';
import { E1 } from '../e1Evaluation.js';
import { N10 } from '../n10Encre.js';
import { pick } from './pickSteps.js';

export const S3: ScenarioDefinition = {
  id: 'S3',
  title: 'Les bonus',
  summary: 'Zone de boost, lance-pierre et tache d’encre : chaque bonus est ramassé par le pilote, préparé par le copilote puis utilisé.',
  durationMin: 8,
  devices: ['table', 'téléphones'],
  notion: 'Transfert pilote-copilote, geste à plusieurs doigts sur la table, perturbation ciblée entre équipes',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    ...pick(E1, ['e1-boost', 'e1-lance']),
    ...pick(N10, ['n10-ramasse', 'n10-lance']),
  ],
};
