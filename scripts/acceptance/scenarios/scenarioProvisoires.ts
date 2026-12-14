/**
 * Cinq séquences du menu provisoire (S1 à S5) : dessin réel du circuit et bouton de départ, manette Wii, joueur seul sous l'encre, étapes reprises, vraie fin de course.
 * Les parcours complets en démonstration et en évaluation sont déjà joués pour chaque scénario par scenarioRules.ts.
 * Liens : server/scenarios/catalog/provisoire/, server/rules/session/raceResult.ts, server/rules/session/seatSetup.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import type { SeatId, Team } from '../../../server/types.js';
import { scenarioById, supportsScenarioMode } from '../../../server/scenarios/catalog/index.js';
import { E1 } from '../../../server/scenarios/catalog/e1Evaluation.js';
import { N8 } from '../../../server/scenarios/catalog/n8PublicAnimateur.js';
import { N10 } from '../../../server/scenarios/catalog/n10Encre.js';
import { VALIDATED_HOLD_MS } from '../../../server/scenarios/scenarioPacing.js';
import { TRACK_PRESENTATION_MS } from '../../../server/track/trackPresentation.js';
import { scenarioCard, scenarioFocus } from '../../../client-shared/scenarioLessons.js';
import { section, test, msg, rig } from '../harness.js';
import { scenarioRig, advanceUntil, stepId, playDemo, replay, eventsFor, logKinds } from './scenarioRig.js';

const def = (id: string) => scenarioById(id)!;
const SEATS: SeatId[] = ['A-pilot', 'A-copilot', 'B-pilot', 'B-copilot'];

section('Scénarios provisoires S1 à S5');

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
  assert.equal(stepId(r), 's1-lancer');
  r.rules.beginRace();
  assert.equal(r.state.scenario!.finished, false, 'le bouton de départ ne répond pas pendant la présentation du circuit');
  r.advance(TRACK_PRESENTATION_MS + 200);
  assert.equal(r.state.phase, 'READY', 'le circuit attend le bouton « Lancer la course »');
  r.rules.beginRace();
  settle();
  assert.equal(r.state.scenario!.finished, true, 'le bouton termine le scénario');
  assert.equal(r.state.phase, 'READY', 'la course n\'est pas démarrée : S1 s\'arrête au départ');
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

test('S3 Bonus : poulpe: the lone phone pilot is inked by the simulated opponent, then answers on their own', () => {
  assert.equal(def('S3').title, 'Bonus : poulpe');
  const r = scenarioRig('S3', 'demo');
  r.state.seats['A-pilot'].taken = true;
  r.state.seats['A-pilot'].connected = true; // le seul humain : pilote cyan sur son téléphone
  advanceUntil(r, () => stepId(r) === 's3-ramasse' && r.state.phase === 'RACE' && r.rules.now >= r.state.sessionStartAt, 10_000, 'course');
  r.advance(200);
  assert.deepEqual(scenarioFocus(r.state), { team: 'A', role: 'pilot' }, 'même quand rose agit, la consigne reste sur le téléphone du joueur');
  assert.match(scenarioCard(r.state, 'A', 'pilot')!.text, /poulpe/);
  advanceUntil(r, () => stepId(r) === 's3-compris', 120_000, 'question');
  const log = r.rules.scenario!.log;
  assert.ok(log.some(entry => entry.kind === 'need' && entry.team === 'B' && entry.detail.startsWith('pickup')), 'rose a ramassé le bonus');
  assert.ok(log.some(entry => entry.kind === 'need' && entry.team === 'A' && entry.detail.startsWith('inkSplat')), 'la tache a touché le joueur');
  r.advance(30_000);
  assert.equal(stepId(r), 's3-compris', 'aucun acteur ne répond à la place du joueur');
  r.rules.scenario!.answer('A', 0);
  advanceUntil(r, () => !!r.state.scenario?.finished, 10_000, 'fin du scénario');
});

test('S3 is demonstration only, because its opponent is simulated', () => {
  assert.equal(supportsScenarioMode(def('S3'), 'demo'), true);
  assert.equal(supportsScenarioMode(def('S3'), 'eval'), false);
  assert.equal(rig().rules.startScenario('S3', 'eval'), false, 'le scénario ne démarre pas en Évaluation');
});

test('S4 reuses steps of E1, N10 and N8 without redefining them', () => {
  const others = [...E1.steps, ...N10.steps, ...N8.steps];
  const own = def('S4').steps.filter(step => !others.includes(step));
  assert.deepEqual(own.map(step => step.id), ['s4-arrivee', 's4-reaction'], 'seules les étapes du spectateur sont propres à S4');
  assert.ok(def('S4').steps.some(step => step.id === 'n10-lance'), 'S4 montre aussi la tache d\'encre');
});

test('S5: the race really ends, and the last step is validated by the result', () => {
  assert.equal(def('S5').endsRace, true);
  const r = scenarioRig('S5', 'demo');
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
