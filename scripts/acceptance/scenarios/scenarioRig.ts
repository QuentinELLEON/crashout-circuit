/**
 * Banc des scénarios guidés : lance un scénario sur le banc de règles, fait avancer le temps et rejoue des événements.
 * Liens : server/scenarios/ScenarioEngine.ts, scripts/acceptance/harness.ts.
 * Importé par les modules de scripts/acceptance/scenarios/.
 */
import assert from 'node:assert/strict';
import type { ScenarioMode } from '../../../server/types.js';
import type { ScenarioDefinition, ScenarioEvent } from '../../../server/scenarios/scenarioTypes.js';
import { rig, type Rig } from '../harness.js';

/** Lance le scénario demandé depuis l'accueil et vérifie qu'il démarre. */
export function scenarioRig(id: string, mode: ScenarioMode): Rig {
  const r = rig();
  r.state.params.difficulty = 'easy'; // réglage par défaut d'une séance
  assert.equal(r.rules.startScenario(id, mode), true, `le scénario ${id} doit démarrer`);
  return r;
}

/** Identifiant de l'étape courante, ou null une fois le scénario terminé. */
export const stepId = (r: Rig): string | null => r.rules.scenario!.step?.id ?? null;

/** Fait avancer la partie par pas de 100 ms jusqu'à la condition, avec une garde pour ne pas boucler. */
export function advanceUntil(r: Rig, done: () => boolean, maxMs = 120_000, what = 'condition'): void {
  for (let t = 0; t < maxMs && !done(); t += 100) r.advance(100);
  assert.ok(done(), `${what} non atteinte en ${maxMs} ms`);
}

/** Joue un scénario de démonstration jusqu'au bout et renvoie les identifiants d'étapes franchies dans l'ordre. */
export function playDemo(r: Rig, maxMs = 600_000): string[] {
  const seen: string[] = [];
  for (let t = 0; t < maxMs && !r.state.scenario?.finished; t += 100) {
    const id = stepId(r);
    if (id && seen.at(-1) !== id) seen.push(id);
    r.advance(100);
  }
  assert.ok(r.state.scenario?.finished, `scénario non terminé : étape ${stepId(r)}`);
  return seen;
}

/** Événements qui valident une étape, produits comme le ferait le jeu (une équipe puis l'autre). */
export function eventsFor(def: ScenarioDefinition, id: string): ScenarioEvent[] {
  const step = def.steps.find(candidate => candidate.id === id)!;
  const events: ScenarioEvent[] = [];
  for (const need of step.needs) {
    for (const team of need.team ? [need.team] : (['A', 'B'] as const)) {
      for (let i = 0; i < (need.count ?? 1); i++) events.push({ kind: need.event, team, ...(need.value !== undefined ? { value: need.value } : {}) });
    }
  }
  return events;
}

/** Rejoue des événements enregistrés, dans l'ordre, comme le ferait le jeu. */
export function replay(r: Rig, events: ScenarioEvent[]): void {
  for (const event of events) r.rules.scenarioEvent(event);
}

/** Liste les types de lignes du journal pour une assertion lisible. */
export const logKinds = (r: Rig): string[] => r.rules.scenario!.log.map(entry => entry.kind);
