/**
 * Reprise d'étapes d'un scénario du catalogue, dans l'ordre demandé, pour composer les scénarios provisoires.
 * Liens : server/scenarios/catalog/p0Soutenance.ts (même principe pour le parcours de soutenance).
 */
import type { ScenarioDefinition, ScenarioStep } from '../../scenarioTypes.js';

/** Reprend, dans l'ordre demandé, des étapes d'un scénario ; un identifiant inconnu est une erreur de catalogue. */
export function pick(source: ScenarioDefinition, ids: string[]): ScenarioStep[] {
  return ids.map(id => {
    const step = source.steps.find(candidate => candidate.id === id);
    if (!step) throw new Error(`Étape ${id} absente de ${source.id}`);
    return step;
  });
}
