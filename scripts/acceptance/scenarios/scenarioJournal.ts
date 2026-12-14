/**
 * Scénarios d'acceptation du menu SCÉNARIOS (2/2) : « Passer », niveaux d'aide, observations, questions, bonus volé et journal exporté.
 * Liens : server/scenarios/ScenarioEngine.ts, server/scenarios/scenarioLog.ts, server/rules/session/scenarioFlow.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import { scenarioLogCsv, skipUsage } from '../../../server/scenarios/scenarioLog.js';
import { section, test, msg } from '../harness.js';
import { scenarioRig, stepId, advanceUntil, playDemo } from './scenarioRig.js';
import type { Rig } from '../harness.js';

/** Lance un scénario d'évaluation qui démarre en course et attend ses feux de départ. */
function evalInRace(id: string): Rig {
  const r = scenarioRig(id, 'eval');
  advanceUntil(r, () => r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  return r;
}

section('Scénarios guidés : journal et commandes de l\'animateur');

test('Passer is logged with the step, the team and the time, and counted per step', () => {
  const r = evalInRace('N2');
  const at = r.rules.now;
  r.rules.scenarioControl(msg({ type: 'ScenarioControl' as const, action: 'skip' as const, team: 'A' as const }));
  const skip = r.rules.scenario!.log.find(entry => entry.kind === 'skip')!;
  assert.deepEqual([skip.step, skip.team, skip.scenario, skip.mode], ['n2-stock', 'A', 'N2', 'eval']);
  assert.ok(skip.t >= at && skip.t <= r.rules.now);
  assert.equal(stepId(r), 'n2-stock', 'les deux équipes doivent valider cette étape');
  r.rules.scenarioControl(msg({ type: 'ScenarioControl' as const, action: 'skip' as const, team: 'B' as const }));
  assert.equal(stepId(r), 'n2-arme');
  assert.deepEqual(skipUsage(r.rules.scenario!.log), [{ step: 'n2-stock', team: 'A', count: 1 }, { step: 'n2-stock', team: 'B', count: 1 }]);
});

test('help level and observation are logged; out-of-range levels and empty notes are ignored', () => {
  const r = evalInRace('N2');
  const control = (extra: object) => r.rules.scenarioControl(msg({ type: 'ScenarioControl' as const, ...extra }) as never);
  control({ action: 'aid', team: 'B', level: 3 });
  control({ action: 'aid', team: 'B', level: 7 });
  control({ action: 'aid', team: 'X', level: 1 });
  control({ action: 'note', text: '   ' });
  control({ action: 'note', text: `  ${'é'.repeat(300)}  ` });
  assert.equal(r.state.scenario!.teams.B.aid, 3);
  const log = r.rules.scenario!.log;
  assert.equal(log.filter(entry => entry.kind === 'aid').length, 1);
  const notes = log.filter(entry => entry.kind === 'note');
  assert.equal(notes.length, 1);
  assert.equal(notes[0].detail.length, 200);
  assert.equal(log.find(entry => entry.kind === 'aid')!.aid, 3, 'le niveau est consigné avec la ligne');
});

test('a question only accepts the answer of its team and a valid choice', () => {
  const r = evalInRace('N7');
  assert.equal(r.state.scenario!.question?.team, 'A');
  r.rules.scenario!.answer('B', 0);
  r.rules.scenario!.answer('A', 9);
  r.rules.scenario!.answer('A', -1);
  assert.equal(stepId(r), 'n7-armee');
  r.rules.scenario!.answer('A', 1);
  assert.equal(stepId(r), 'n7-etat');
  const answer = r.rules.scenario!.log.find(entry => entry.kind === 'answer')!;
  assert.equal(answer.team, 'A');
  assert.match(answer.detail, /Rose/);
});

test('the stolen bonus is credited to the thief and the owner copilot is told on their phone', () => {
  const r = scenarioRig('N2', 'demo');
  advanceUntil(r, () => stepId(r) === 'n2-compris', 120_000, 'étape de compréhension');
  assert.match(r.state.scenario!.notice['A-copilot'] ?? '', /volé/);
  assert.equal(r.state.scenario!.notice['B-copilot'], undefined, 'le voleur ne reçoit rien');
  const steal = r.rules.scenario!.log.find(entry => entry.kind === 'need' && entry.detail.startsWith('itemStolen'))!;
  assert.equal(steal.team, 'B');
  assert.match(steal.detail, /actor/, 'en démonstration le geste est étiqueté comme simulé');
});

test('stopping a scenario returns to the lobby and keeps the journal downloadable', () => {
  const r = evalInRace('N2');
  r.rules.scenarioControl(msg({ type: 'ScenarioControl' as const, action: 'stop' as const }));
  assert.equal(r.state.phase, 'LOBBY');
  assert.equal(r.state.scenario, null);
  assert.equal(r.rules.scenario, null);
  assert.equal(r.rules.scenarioArchive!.log.at(-1)!.kind, 'stop');
  assert.equal(r.rules.startScenario('N2', 'demo'), true, 'on peut relancer');
});

test('the CSV journal escapes fields and neutralises spreadsheet formulas', () => {
  const r = evalInRace('N2');
  r.rules.scenario!.note('=HYPERLINK("http://x")');
  r.rules.scenario!.note('a,b;c "d"');
  const csv = r.rules.scenario!.csv();
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 't,scenario,mode,step,stepIndex,team,aid,kind,detail');
  assert.ok(csv.includes('"\'=HYPERLINK(""http://x"")"'), 'préfixe apostrophe contre la formule');
  assert.ok(csv.includes('"a,b;c ""d"""'));
  assert.match(lines[1], /^\d{4}-\d\d-\d\dT.*Z,N2,eval,n2-stock,0,,0,start,/);
  assert.equal(scenarioLogCsv([]), 't,scenario,mode,step,stepIndex,team,aid,kind,detail\n');
});

test('a finished demonstration keeps a complete journal and the table state says finished', () => {
  const r = scenarioRig('N5', 'demo');
  playDemo(r);
  assert.equal(r.state.scenario!.finished, true);
  assert.equal(r.state.scenario!.question, null);
  assert.equal(r.rules.scenario!.log.at(-1)!.kind, 'finish');
});
