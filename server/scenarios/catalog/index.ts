/**
 * Catalogue des scénarios guidés du menu SCÉNARIOS : données pures, partagées par le serveur, la table et les téléphones.
 * Liens : server/scenarios/scenarioTypes.ts, docs/ihm-reparties/scenarios-demonstration.md.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';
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

/** Scénarios dans l'ordre d'affichage du menu. */
export const SCENARIOS: readonly ScenarioDefinition[] = [N1, E1, N2, N3, N4, N5, N6, N7, N8, N9, N10, P0];

/** Retrouve un scénario par son identifiant, ou undefined s'il est inconnu. */
export function scenarioById(id: unknown): ScenarioDefinition | undefined {
  return SCENARIOS.find(scenario => scenario.id === id);
}
