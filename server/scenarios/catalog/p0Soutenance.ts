/**
 * P0 · Parcours de soutenance : extraits des autres scénarios enchaînés pour une démonstration de 12 minutes avec quatre téléphones.
 * Les étapes sont reprises telles quelles : le parcours ne redéfinit aucune règle.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (§4).
 */
import type { ScenarioDefinition, ScenarioStep } from '../scenarioTypes.js';
import { E1 } from './e1Evaluation.js';
import { N1 } from './n1Connexion.js';
import { N2 } from './n2StockSecret.js';
import { N3 } from './n3PoseDistance.js';
import { N4 } from './n4DeuxPannes.js';
import { N6 } from './n6Coupure.js';

/** Reprend, dans l'ordre demandé, des étapes d'un scénario du catalogue. */
function pick(source: ScenarioDefinition, ids: string[]): ScenarioStep[] {
  return ids.map(id => source.steps.find(step => step.id === id)!);
}

export const P0: ScenarioDefinition = {
  id: 'P0',
  title: 'Parcours de soutenance',
  summary: 'Connexion, complémentarité pilote / copilote, privé vers public et vol, pose à distance, réparation à deux, continuité d’état : 12 minutes.',
  durationMin: 12,
  devices: ['table', 'quatre téléphones'],
  notion: 'Parcours de la démonstration : connexion, complémentarité, territoires, transfert, collaboration synchrone, continuité d’état',
  start: 'setup',
  drawCircuit: 'never',
  steps: [
    ...pick(N1, ['n1-appareils', 'n1-depart']),
    ...pick(E1, ['e1-auto', 'e1-boost']),
    ...pick(N2, ['n2-stock', 'n2-arme', 'n2-vol']),
    ...pick(N3, ['n3-pose', 'n3-deplace']),
    ...pick(N4, ['n4-pannes', 'n4-reparation']),
    ...pick(N6, ['n6-coupure', 'n6-reprise']),
  ],
};
