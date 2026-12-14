/**
 * Six séquences du menu provisoire (S1 à S6) : dessin réel du circuit, manette Wii, étapes reprises, un rôle à la fois, vraie fin de course.
 * Les parcours complets en démonstration et en évaluation sont déjà joués pour chaque scénario par scenarioRules.ts.
 * Liens : server/scenarios/catalog/provisoire/, server/rules/session/raceResult.ts, server/rules/session/seatSetup.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import type { SeatId, Team } from '../../../server/types.js';
import { scenarioById } from '../../../server/scenarios/catalog/index.js';
import { E1 } from '../../../server/scenarios/catalog/e1Evaluation.js';
import { N8 } from '../../../server/scenarios/catalog/n8PublicAnimateur.js';
import { N10 } from '../../../server/scenarios/catalog/n10Encre.js';
import { VALIDATED_HOLD_MS } from '../../../server/scenarios/scenarioPacing.js';
import { TRACK_PRESENTATION_MS } from '../../../server/track/trackPresentation.js';
import { scenarioCard } from '../../../client-shared/scenarioLessons.js';
import { section, test, msg } from '../harness.js';
import { scenarioRig, advanceUntil, stepId, playDemo, replay, eventsFor, logKinds } from './scenarioRig.js';

const def = (id: string) => scenarioById(id)!;
const SEATS: SeatId[] = ['A-pilot', 'A-copilot', 'B-pilot', 'B-copilot'];

section('Scénarios provisoires S1 à S6');

test('S1: the players draw the circuit themselves, and every real gesture validates its step', async () => {
  const r = scenarioRig('S1', 'demo');
  r.advance(20_000);
  assert.equal(stepId(r), 's1-ancres', 'aucun acteur ne dessine à la place des joueurs');
  assert.equal(r.state.phase, 'MAP');
  const settle = () => r.advance(VALIDATED_HOLD_MS + 200);
  r.rules.onMapDivider(msg({ type: 'MapDivider' as const, a: { x: 480, y: 540 }, b: { x: 1440, y: 540 } }));
  settle();
  assert.equal(stepId(r), 's1-traces');
  const t = r.state.mapTargets!;
  r.rules.onStrokeDraw(msg({ type: 'StrokeDraw' as const, creator: 'A' as Team, pts: [t.A[0], { x: 700, y: 680 }, { x: 1100, y: 760 }, t.A[1]] }));
  settle();
  assert.equal(stepId(r), 's1-traces', 'le tracé rose manque encore');
  r.rules.onStrokeDraw(msg({ type: 'StrokeDraw' as const, creator: 'B' as Team, pts: [t.B[0], { x: 1220, y: 390 }, { x: 820, y: 320 }, t.B[1]] }));
  settle();
  assert.equal(stepId(r), 's1-circuit');
  r.rules.onGenerateTrack();
  await new Promise(done => setTimeout(done, 30));
  settle();
  assert.equal(stepId(r), 's1-depart');
  r.advance(TRACK_PRESENTATION_MS + 200);
  r.rules.beginRace();
  advanceUntil(r, () => !!r.state.scenario?.finished, 180_000, 'premier portique');
  assert.deepEqual(logKinds(r).filter(kind => kind === 'actor'), [], 'le circuit n\'a été dessiné par aucun acteur simulé');
});

test('S2: choosing devices, linking the Wii remote and starting the race each validate their own step in evaluation', () => {
  const r = scenarioRig('S2', 'eval');
  assert.equal(stepId(r), 's2-appareils');
  for (const seat of SEATS) r.rules.setSeatDevice(msg({ type: 'SetSeatDevice' as const, seat, device: 'table' as const }));
  assert.equal(stepId(r), 's2-wii', 'les deux postes de chaque équipe ont choisi');
  r.rules.setWiimote(msg({ type: 'SetWiimote' as const, team: 'B' as Team, number: null }));
  assert.equal(stepId(r), 's2-wii', 'retirer une manette ne vaut pas liaison');
  r.rules.setWiimote(msg({ type: 'SetWiimote' as const, team: 'B' as Team, number: 1 }));
  assert.equal(stepId(r), 's2-depart', 'la manette liée à l\'équipe rose valide l\'étape');
  r.rules.confirmSetup();
  advanceUntil(r, () => stepId(r) === 's2-direction' && r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  for (const id of ['s2-direction', 's2-pedale', 's2-libre']) {
    assert.equal(stepId(r), id);
    replay(r, eventsFor(def('S2'), id));
  }
  assert.ok(r.state.scenario!.finished);
});

test('S3 and S5 reuse steps of E1, N10 and N8 without redefining them', () => {
  const others = [...E1.steps, ...N10.steps, ...N8.steps];
  for (const id of ['S3', 'S5']) {
    const own = def(id).steps.filter(step => !others.includes(step));
    assert.deepEqual(own.map(step => step.id), id === 'S5' ? ['s5-arrivee', 's5-reaction'] : [], `${id} : seules les étapes du spectateur sont propres à S5`);
  }
  assert.deepEqual(def('S3').steps.map(step => step.id), ['e1-boost', 'e1-lance', 'n10-ramasse', 'n10-lance']);
  assert.ok(def('S5').steps.some(step => step.id === 'n10-lance'), 'S5 montre aussi la tache d\'encre');
});

test('S4: one role plays at a time and the other is told to look at that screen', () => {
  const r = scenarioRig('S4', 'demo');
  advanceUntil(r, () => r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  const pilotStep = scenarioCard(r.state, 'A', 'copilot')!.text;
  assert.match(pilotStep, /regardez celui de votre pilote/);
  assert.match(scenarioCard(r.state, 'A', 'pilot')!.text, /Écran du pilote/);
  const seen = playDemo(r);
  assert.deepEqual(seen, def('S4').steps.map(step => step.id));
  const copilotStep = def('S4').steps[3];
  assert.match(copilotStep.text.pilot, /regardez celui de votre copilote/);
  assert.match(copilotStep.text.copilot, /Écran du copilote/);
});

test('S6: the race really ends, and the last step is validated by the result', () => {
  assert.equal(def('S6').endsRace, true);
  const r = scenarioRig('S6', 'demo');
  playDemo(r);
  assert.equal(r.state.phase, 'RESULT', 'la course est allée jusqu\'au résultat');
  assert.ok(r.state.winner, 'un vainqueur est désigné');
  assert.ok(Math.max(r.state.cars.A.lap, r.state.cars.B.lap) >= r.state.params.lapsToWin);
  const finish = r.rules.scenario!.log.find(entry => entry.kind === 'need' && entry.detail.startsWith('raceFinished'));
  assert.ok(finish, 'l\'événement de fin de course valide l\'étape');
});

test('the other scenarios still never end the race by themselves', () => {
  const r = scenarioRig('N10', 'demo');
  advanceUntil(r, () => r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  r.state.cars.A.lap = r.state.params.lapsToWin;
  r.advance(500);
  assert.equal(r.state.phase, 'RACE', 'un scénario sans endsRace ne termine pas la course');
  assert.equal(r.state.winner, null);
});
