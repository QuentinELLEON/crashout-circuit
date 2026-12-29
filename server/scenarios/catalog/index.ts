/**
 * Catalogue des scénarios guidés du menu SCÉNARIOS : données pures, partagées par le serveur, la table et les téléphones.
 * Liens : server/scenarios/scenarioTypes.ts, docs/ihm-reparties/scenarios-demonstration.md.
 */
import type { ScenarioMode } from '../../types.js';
import type { ScenarioDefinition } from '../scenarioTypes.js';
import { COPILOT_ACCESSIBLE, COPILOT_CLASSIC } from '../copilot/tutorials.js';
import { E1 } from './e1Evaluation.js';
import { N1 } from './n1Connexion.js';
import { N2 } from './n2StockSecret.js';
import { N3 } from './n3PoseDistance.js';
import { N4 } from './n4DeuxPannes.js';
import { N5 } from './n5Migration.js';
import { N6 } from './n6Coupure.js';
import { N7, N9 } from './n7n9.js';
import { N8 } from './n8PublicAnimateur.js';
import { N10 } from './n10Encre.js';
import { P0 } from './p0Soutenance.js';
import { PROVISIONAL_SCENARIOS } from './provisoire/menuProvisoire.js';
import { D1 } from '../drift/d1Drift.js';

/**
 * Menu provisoire : les cinq séquences de présentation remplacent les cartes habituelles (quatre en Évaluation : S3 est réservée
 * à la Démonstration, où l'adversaire est simulé) ; les deux tutoriels du copilote (T1, T2) restent en tête en Démonstration,
 * le seul mode où ils existent.
 * Passer à false rétablit l'ancien menu ; les anciens scénarios restent lançables depuis /admin dans tous les cas.
 */
export const PROVISIONAL_MENU: boolean = true;

/** Catalogue complet, y compris les exercices réservés à l'animateur. */
export const SCENARIOS: readonly ScenarioDefinition[] = [...PROVISIONAL_SCENARIOS, D1, N1, E1, N2, N3, N4, N5, N6, N7, N8, N9, N10, P0, COPILOT_CLASSIC, COPILOT_ACCESSIBLE];
const PUBLIC_SCENARIOS = [N1, E1, N5, N6, N7, N8, N9, N10, P0];
const DEMO_SCENARIOS = [COPILOT_CLASSIC, COPILOT_ACCESSIBLE, D1, ...PUBLIC_SCENARIOS];

/** Menu provisoire : les deux tutoriels du copilote d'abord, en Démonstration seulement, puis les séquences. */
const PROVISIONAL_DEMO = [COPILOT_CLASSIC, COPILOT_ACCESSIBLE, ...PROVISIONAL_SCENARIOS, D1];
/** En Évaluation, personne ne joue les rôles simulés : les séquences réservées à la Démonstration n'y figurent pas. */
const PROVISIONAL_EVAL = PROVISIONAL_SCENARIOS.filter(def => !def.demoOnly);

/** Cartes publiques dans l'ordre où elles sont dessinées et sélectionnées. */
export function menuScenarios(mode: ScenarioMode): readonly ScenarioDefinition[] {
  if (PROVISIONAL_MENU) return mode === 'demo' ? PROVISIONAL_DEMO : PROVISIONAL_EVAL;
  return mode === 'demo' ? DEMO_SCENARIOS : PUBLIC_SCENARIOS;
}

/** Les tutoriels du copilote et les scénarios à adversaire simulé sont réservés au mode Démonstration. */
export function supportsScenarioMode(def: ScenarioDefinition, mode: ScenarioMode): boolean {
  return mode === 'demo' || (mode === 'eval' && !def.copilotTutorial && !def.demoOnly);
}

/** Retrouve un scénario par son identifiant, ou undefined s'il est inconnu. */
export function scenarioById(id: unknown): ScenarioDefinition | undefined {
  return SCENARIOS.find(scenario => scenario.id === id);
}
