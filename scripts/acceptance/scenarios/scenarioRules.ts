/**
 * Scénarios d'acceptation du menu SCÉNARIOS (1/2) : catalogue, bouton du tutoriel, démonstrations complètes et mode Évaluation.
 * Liens : server/scenarios/ScenarioEngine.ts, server/scenarios/catalog/index.ts, scripts/acceptance/scenarios/scenarioRig.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import { SCENARIOS, supportsScenarioMode } from '../../../server/scenarios/catalog/index.js';
import { TUTORIAL_BUTTON_ENABLED } from '../../../server/scenarios/tutorialButton.js';
import { DRIFT_CAR_STEP, DRIFT_PILOT, DRIFT_SCENARIO } from '../../../server/protocol/pilotDrift.js';
import { section, test, rig } from '../harness.js';
import { scenarioRig, stepId, playDemo, advanceUntil, replay, logKinds, eventsFor } from './scenarioRig.js';

section('Scénarios guidés : catalogue');

test('scenario catalogue is declarative and every step is validated by a real event, never by a timer', () => {
  const ids = new Set<string>();
  for (const def of SCENARIOS) {
    assert.ok(!ids.has(def.id), `identifiant en double ${def.id}`);
    ids.add(def.id);
    assert.ok(def.title && def.summary && def.notion && def.durationMin > 0 && def.devices.length > 0, `${def.id} : en-tête incomplet`);
    const stepIds = new Set<string>();
    for (const step of def.steps) {
      const where = `${def.id}/${step.id}`;
      assert.ok(!stepIds.has(step.id), `${where} : étape en double`);
      stepIds.add(step.id);
      assert.ok(step.needs.length > 0, `${where} : aucun événement réel ne valide l'étape`);
      assert.ok(step.text.pilot && step.text.copilot, `${where} : consigne manquante`);
      assert.equal(step.aid.length, 3, `${where} : trois niveaux d'aide attendus`);
      assert.ok(step.observe.length > 0 && step.durationS > 0, `${where} : observation ou durée manquante`);
      assert.ok(!/magicien|\boz\b/i.test(JSON.stringify(step)), `${where} : le Magicien d'Oz est hors périmètre`);
    }
  }
  assert.deepEqual(SCENARIOS.map(def => def.id), ['S1', 'S2', 'S3', 'S4', 'S5', 'D1', 'N1', 'E1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9', 'N10', 'P0', 'T1', 'T2']);
});

test('the parcours P0 only reuses steps of the other scenarios', () => {
  const p0 = SCENARIOS.find(def => def.id === 'P0')!;
  const others = SCENARIOS.filter(def => def.id !== 'P0').flatMap(def => def.steps);
  for (const step of p0.steps) assert.ok(others.includes(step), `${step.id} n'existe dans aucun autre scénario`);
});

section('Scénarios guidés : tutoriel conservé, bouton désactivé');

test('the tutorial button is off by default but the tutorial code still runs', () => {
  assert.equal(TUTORIAL_BUTTON_ENABLED, false, 'le bouton se réactive seulement avec CRASHOUT_TUTORIAL_BUTTON=1');
  const r = rig();
  assert.equal(r.state.tutorialButton, false);
  r.rules.startTutorial('table');
  assert.ok(r.state.tutorial, 'la commande StartTutorial fonctionne toujours');
  assert.equal(r.rules.startScenario('N2', 'demo'), false, 'pas de scénario pendant le tutoriel');
  assert.equal(r.state.scenario, null);
});

test('a scenario refuses an unknown id or mode, and excludes the tutorial once started', () => {
  const r = rig();
  assert.equal(r.rules.startScenario('Z9', 'demo'), false);
  assert.equal(r.rules.startScenario('N2', 'autre' as 'demo'), false);
  assert.equal(r.rules.startScenario('T1', 'eval'), false);
  assert.equal(r.rules.startScenario('T2', 'eval'), false);
  assert.equal(r.rules.startScenario('N2', 'demo'), true);
  assert.equal(r.rules.startScenario('N3', 'demo'), false, 'un seul scénario à la fois');
  r.rules.startTutorial('table');
  assert.equal(r.state.tutorial, null, 'le tutoriel ne démarre pas pendant un scénario');
});

section('Scénarios guidés : démonstrations');

// La création du circuit et le drift D1 nécessitent les actions des joueurs. Le test réseau pilot-drift.ts rejoue la prise réelle.
for (const def of SCENARIOS.filter(candidate => !candidate.copilotTutorial && candidate.drawCircuit !== 'always' && candidate.id !== DRIFT_SCENARIO)) {
  test(`${def.id} plays to the end in demonstration with simulated actors and no skip`, () => {
    const r = scenarioRig(def.id, 'demo');
    const seen = playDemo(r);
    assert.deepEqual(seen, def.steps.map(step => step.id), 'toutes les étapes dans l\'ordre');
    const kinds = logKinds(r);
    assert.equal(kinds.filter(kind => kind === 'complete').length, def.steps.length);
    assert.ok(!kinds.includes('skip'), 'aucun « Passer » en démonstration');
    assert.equal(kinds.at(-1), 'finish');
    const stamps = r.rules.scenario!.log.map(entry => entry.t);
    assert.deepEqual(stamps, [...stamps].sort((a, b) => a - b), 'journal chronologique');
  });
}

test('D1 waits for the pilot phone and never simulates or skips the drift', () => {
  const r = scenarioRig(DRIFT_SCENARIO, 'demo');
  r.rules.confirmSetup();
  r.advance(15_000);
  assert.equal(r.state.phase, 'SETUP');
  assert.equal(r.state.seatDevices[DRIFT_PILOT], 'phone');
  r.state.seats[DRIFT_PILOT] = { taken: true, connected: true };
  r.rules.confirmSetup();
  r.advance(18_000);
  assert.equal(stepId(r), DRIFT_CAR_STEP);
  r.rules.scenario?.skip('A');
  assert.deepEqual(r.state.scenario?.teams.A.progress, [0, 0]);
  assert.ok(!logKinds(r).includes('actor'));
});

section('Scénarios guidés : mode Évaluation');

test('evaluation has no simulated actor: the step waits for the real events of the players', () => {
  const r = scenarioRig('N2', 'eval');
  r.advance(3_200);
  advanceUntil(r, () => r.state.phase === 'RACE', 5_000, 'course');
  r.advance(30_000);
  assert.equal(stepId(r), 'n2-stock', 'sans humain, rien n\'avance');
  assert.ok(!logKinds(r).includes('actor'));
  assert.equal(r.state.scenario!.mode, 'eval');
});

for (const def of SCENARIOS.filter(candidate => candidate.start === 'race' && supportsScenarioMode(candidate, 'eval'))) {
  test(`${def.id} in evaluation completes when the real events of each step are replayed`, () => {
    const r = scenarioRig(def.id, 'eval');
    for (const step of def.steps) {
      advanceUntil(r, () => stepId(r) === step.id && r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, `entrée dans ${step.id}`);
      r.advance(200);
      replay(r, eventsFor(def, step.id));
    }
    assert.ok(r.state.scenario!.finished, `scénario non terminé : ${stepId(r)}`);
    assert.ok(!logKinds(r).includes('actor'));
  });
}
