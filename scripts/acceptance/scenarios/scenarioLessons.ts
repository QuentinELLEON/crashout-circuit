/**
 * Scénarios d'acceptation du menu SCÉNARIOS (3/3) : consignes partagées par rôle, aucun indice en Évaluation, progression
 * commune sans donnée privée et alerte prioritaire unique d'un téléphone.
 * Liens : client-shared/scenarioLessons.ts, client-shared/priorityAlert.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import { scenarioCard, scenarioProgress, scenarioQuestion, scenarioNotice } from '../../../client-shared/scenarioLessons.js';
import { priorityAlert } from '../../../client-shared/priorityAlert.js';
import { SCENARIOS } from '../../../server/scenarios/catalog/index.js';
import { spectatorState } from '../../../server/net/spectatorState.js';
import { section, test } from '../harness.js';
import { scenarioRig, advanceUntil, stepId } from './scenarioRig.js';

section('Scénarios guidés : consignes partagées');

test('instructions differ by role and team, and no placeholder is left in any text', () => {
  const r = scenarioRig('N2', 'demo');
  const pilot = scenarioCard(r.state, 'A', 'pilot')!, copilot = scenarioCard(r.state, 'A', 'copilot')!;
  assert.notEqual(pilot.text, copilot.text);
  assert.equal(scenarioCard(r.state, 'B', 'copilot')!.text, 'Répondez à la question : que sait-on du stock cyan ?', 'variante propre à l\'équipe rose');
  for (const def of SCENARIOS) for (const step of def.steps) {
    const all = [step.text.pilot, step.text.copilot, step.text.hint ?? '', ...Object.values(step.byTeam ?? {}).flatMap(t => Object.values(t))].join(' ');
    assert.ok(!/\{(?!team\}|other\})/.test(all.replace(/\{team\}|\{other\}/g, '')), `${step.id} : accolade inattendue`);
  }
});

test('in evaluation the participants get no instruction card, hint, step title or help', () => {
  const r = scenarioRig('N2', 'eval');
  assert.equal(scenarioCard(r.state, 'A', 'pilot'), null);
  assert.equal(scenarioCard(r.state, 'B', 'copilot'), null);
  const view = spectatorState(r.state, false);
  assert.equal(view.scenarioBanner!.stepTitle, null, 'le public ne lit pas l\'intitulé de l\'étape en évaluation');
  assert.equal(JSON.stringify(r.state.scenario).includes('Touchez'), false, 'aucune consigne d\'aide dans l\'état diffusé');
});

test('the shared state carries only the common progress: no step text, no stock, no private message by default', () => {
  const r = scenarioRig('N2', 'demo');
  const wire = JSON.stringify(r.state.scenario);
  assert.ok(!/Répondez|Ramassez|Touchez/.test(wire), 'les consignes ne voyagent pas dans l\'état');
  const progress = scenarioProgress(r.state)!;
  assert.deepEqual([progress.step, progress.total, progress.finished], [1, 4, false]);
  assert.deepEqual(Object.keys(progress.teams), ['A', 'B']);
});

test('a team that finished its part waits for the other team with a neutral message', () => {
  const r = scenarioRig('N6', 'demo');
  advanceUntil(r, () => r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  assert.equal(r.state.scenario!.teams.A.done, true, 'cyan n\'a rien à faire à cette étape');
  assert.equal(scenarioCard(r.state, 'A', 'pilot')!.text, 'Votre équipe a terminé cette étape.');
  assert.equal(scenarioProgress(r.state)!.teams.A.done, true);
  assert.equal(stepId(r), 'n6-coupure');
});

test('a question is only offered to its team and device; a notice only to its seat', () => {
  const r = scenarioRig('N7', 'eval');
  advanceUntil(r, () => r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  assert.equal(scenarioQuestion(r.state, 'A', 'table')?.id, 'n7-armee');
  assert.equal(scenarioQuestion(r.state, 'A', 'phone'), null);
  assert.equal(scenarioQuestion(r.state, 'B', 'table'), null);
  r.rules.scenario!.notify('A-copilot', 'Bonus volé');
  assert.equal(scenarioNotice(r.state, 'A-copilot'), 'Bonus volé');
  assert.equal(scenarioNotice(r.state, 'B-copilot'), '');
});

section('Scénarios guidés : alerte prioritaire unique');

test('a phone shows one alert at a time, the most urgent first (N4)', () => {
  const r = scenarioRig('N4', 'demo');
  r.state.phase = 'RACE';
  assert.equal(priorityAlert(r.state, 'A', 'pilot'), null);
  r.state.phase = 'PAUSED';
  assert.equal(priorityAlert(r.state, 'A', 'pilot')?.id, 'paused');
  r.state.seats['A-copilot'] = { taken: true, connected: false };
  assert.equal(priorityAlert(r.state, 'A', 'pilot')?.id, 'partner-offline', 'partenaire déconnecté avant pause');
  r.state.stones = [{ id: 's', from: { x: 0, y: 0 }, target: { ...r.state.cars.A.pos }, launchedAt: 0, impactAt: 1, team: 'B' }];
  assert.equal(priorityAlert(r.state, 'A', 'pilot')?.id, 'stone');
  r.rules.scenario!.notify('A-pilot', 'Bonus volé');
  assert.equal(priorityAlert(r.state, 'A', 'pilot')?.id, 'item-stolen');
  r.state.phase = 'RACE';
  r.state.cars.A.disabled = true;
  r.state.cars.B.disabled = true;
  assert.equal(priorityAlert(r.state, 'A', 'pilot')?.id, 'car-disabled', 'la panne passe avant tout');
  assert.equal(priorityAlert(r.state, 'B', 'copilot')?.id, 'car-disabled');
  assert.notEqual(priorityAlert(r.state, 'A', 'pilot')!.text, priorityAlert(r.state, 'A', 'copilot')!.text, 'texte propre à chaque rôle');
});
