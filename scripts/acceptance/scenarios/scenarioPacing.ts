/**
 * Rythme des scénarios de démonstration : temps de lecture avant que les rôles simulés agissent, pause sur l'étape validée,
 * « Passer › » pendant cette pause, et mode Évaluation inchangé (aucune attente ajoutée).
 * Liens : server/scenarios/scenarioPacing.ts, server/scenarios/ScenarioEngine.ts, client-shared/scenarioLessons.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import { SCENARIOS } from '../../../server/scenarios/catalog/index.js';
import { readingMs, READ_BASE_MS, READ_MAX_MS, VALIDATED_HOLD_MS } from '../../../server/scenarios/scenarioPacing.js';
import { scenarioCard, scenarioFocus } from '../../../client-shared/scenarioLessons.js';
import { section, test, msg } from '../harness.js';
import { scenarioRig, advanceUntil, stepId, logKinds } from './scenarioRig.js';
import type { Rig } from '../harness.js';

section('Scénarios guidés : rythme de lecture');

/** Lance N10 en démonstration et attend la première étape en course, au moment où ses rôles simulés sont programmés. */
function n10AtFirstStep(): Rig {
  const r = scenarioRig('N10', 'demo');
  advanceUntil(r, () => r.rules.scenario!.forcedItem('B') === 'ink', 20_000, 'entrée dans la première étape');
  return r;
}

/** Fait avancer N10 jusqu'à la validation de la première étape, avant son changement. */
function n10Validated(): Rig {
  const r = n10AtFirstStep();
  advanceUntil(r, () => r.state.scenario!.validated === true, 120_000, 'étape validée');
  return r;
}

test('the reading time grows with the text and stays within the bounds', () => {
  for (const def of SCENARIOS) {
    for (const step of def.steps) {
      const ms = readingMs(step);
      assert.ok(ms >= READ_BASE_MS && ms <= READ_MAX_MS, `${step.id} : ${ms} ms hors des bornes`);
    }
  }
  const short = { ...SCENARIOS[0].steps[0], text: { pilot: 'Roulez.', copilot: 'Attendez.' }, byTeam: undefined, question: undefined };
  const long = { ...short, text: { pilot: 'Roulez. '.repeat(10), copilot: 'Attendez. '.repeat(8) } };
  assert.ok(readingMs(long) > readingMs(short), 'une consigne longue laisse plus de temps');
});

test('demonstration: the simulated roles wait for the reading time before the first gesture', () => {
  const r = n10AtFirstStep();
  const step = r.rules.scenario!.step!;
  r.advance(readingMs(step) - 300);
  assert.ok(!logKinds(r).includes('actor'), 'personne n\'agit pendant que la consigne se lit');
  assert.equal(stepId(r), 'n10-ramasse');
  r.advance(1500);
  assert.ok(logKinds(r).includes('actor'), 'le geste simulé part une fois la consigne lue');
});

test('demonstration: a validated step stays on screen before the next one, with its card saying so', () => {
  const r = n10Validated();
  assert.equal(stepId(r), 'n10-ramasse', 'la validation n\'enchaîne pas aussitôt');
  assert.ok(r.state.scenario!.teams.B.done);
  assert.equal(scenarioCard(r.state, 'B', 'pilot')?.text, 'Étape validée.');
  assert.ok(scenarioFocus(r.state), 'la carte de la table garde son poste pendant la pause');
  r.advance(VALIDATED_HOLD_MS - 300);
  assert.equal(stepId(r), 'n10-ramasse', 'la pause n\'est pas finie');
  r.advance(500);
  assert.equal(stepId(r), 'n10-lance');
  assert.ok(!r.state.scenario!.validated, 'la pause est levée avec l\'étape suivante');
  assert.notEqual(scenarioCard(r.state, 'B', 'pilot')?.text, 'Étape validée.');
});

test('demonstration: Passer during the pause moves on at once and is not counted as a skipped step', () => {
  const r = n10Validated();
  r.rules.scenarioControl(msg({ type: 'ScenarioControl' as const, action: 'skip' as const, team: 'A' as const }));
  assert.equal(stepId(r), 'n10-lance');
  assert.ok(!r.state.scenario!.validated);
  assert.ok(!logKinds(r).includes('skip'), 'l\'étape était déjà validée : rien à consigner comme saut');
  r.advance(VALIDATED_HOLD_MS + 500);
  assert.equal(stepId(r), 'n10-lance', 'l\'ancienne minuterie n\'avance pas une seconde fois');
});

test('demonstration: pausing the game does not use up the pause on the validated step', () => {
  const r = n10Validated();
  r.rules.togglePause();
  r.advance(VALIDATED_HOLD_MS * 3);
  r.rules.togglePause();
  assert.equal(stepId(r), 'n10-ramasse', 'la pause de la partie suspend aussi celle de l\'étape');
  r.advance(VALIDATED_HOLD_MS + 200);
  assert.equal(stepId(r), 'n10-lance');
});

test('evaluation: a step validated by the players moves on at once, with no reading delay added', () => {
  const r = scenarioRig('N10', 'eval');
  advanceUntil(r, () => stepId(r) === 'n10-ramasse' && r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  r.rules.scenario!.emit({ kind: 'pickup', team: 'B' });
  assert.equal(stepId(r), 'n10-lance');
  assert.ok(!r.state.scenario!.validated);
});
