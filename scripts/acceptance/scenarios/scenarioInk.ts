/**
 * Scénario N10 (Sous l'encre) : rose ramasse et lance l'encre, le pilote cyan reçoit la tache et perd en maniabilité.
 * Liens : server/scenarios/catalog/n10Encre.ts, server/rules/gameplay/ink/inkItem.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import { section, test } from '../harness.js';
import { scenarioRig, advanceUntil, stepId } from './scenarioRig.js';

section('Scénarios guidés : N10 · Sous l\'encre');

test('N10 demonstration: rose collects an ink, throws it, and the cyan pilot is inked while rose stock is spent', () => {
  const r = scenarioRig('N10', 'demo');
  advanceUntil(r, () => stepId(r) === 'n10-lance', 120_000, 'étape du lancer');
  assert.equal(r.state.cars.B.heldItem, 'ink', 'rose a ramassé une vraie encre');
  assert.equal(r.state.cars.A.inkUntil, 0, 'cyan n\'est pas encore touché');
  advanceUntil(r, () => stepId(r) === 'n10-compris', 60_000, 'étape de la question');
  assert.ok(r.state.cars.A.inkUntil > 0, 'le pilote cyan a reçu la tache');
  assert.equal(r.state.cars.B.inkUntil, 0, 'rose n\'est pas touché');
  assert.equal(r.state.cars.B.heldItem, null, 'l\'encre est consommée');
});

test('N10 evaluation: the splash step only completes on a real ink hit against cyan', () => {
  const r = scenarioRig('N10', 'eval');
  advanceUntil(r, () => stepId(r) === 'n10-ramasse' && r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  r.rules.scenario!.emit({ kind: 'pickup', team: 'B' });
  assert.equal(stepId(r), 'n10-lance');
  r.state.cars.B.heldItem = 'ink';
  r.rules.scenario!.emit({ kind: 'inkSplat', team: 'B' });
  assert.equal(stepId(r), 'n10-lance', 'une tache sur rose ne valide pas l\'étape');
  r.rules.onPower('B');
  assert.equal(stepId(r), 'n10-compris', 'la vraie tache sur cyan valide l\'étape');
});
