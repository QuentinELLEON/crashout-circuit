/**
 * Scénarios d'acceptation du menu SCÉNARIOS sur la table : bouton, menu orienté des deux côtés, choix du mode, « Passer › »,
 * question sur la table et sortie, et bouton TUTORIEL masqué par défaut.
 * Liens : client-table/ui/scenarioMenu.ts, client-table/ui/ScenarioOverlay.ts, client-table/gesture/scenarioContacts.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import type { GameState, Team, Vec2 } from '../../../server/types.js';
import { LOGICAL_W, LOGICAL_H } from '../../../server/layout.js';
import { START_SCENARIO_BUTTON, START_TUTORIAL_BUTTON } from '../../../client-table/renderer/Renderer.js';
import { scenarioCardRect, SCENARIO_MODES, SCENARIO_BACK } from '../../../client-table/ui/scenarioMenu.js';
import { scenarioChoiceCenter, scenarioSkipCenter } from '../../../client-table/ui/ScenarioOverlay.js';
import { scenarioFocus } from '../../../client-shared/scenarioLessons.js';
import { SCENARIOS } from '../../../server/scenarios/catalog/index.js';
import { section, test } from '../harness.js';
import { tableClient } from '../scenarioActions.js';

const centre = (b: { x: number; y: number; w: number; h: number }): Vec2 => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** Position du point local d'une moitié du menu sur la table, du côté bas ou du côté haut (tourné de 180°). */
const onSide = (p: Vec2, top: boolean): Vec2 => (top ? { x: LOGICAL_W / 2 - p.x, y: LOGICAL_H / 2 - p.y } : { x: LOGICAL_W / 2 + p.x, y: LOGICAL_H / 2 + p.y });

/** Pose puis lève un doigt, avec un identifiant neuf à chaque appel. */
let finger = 100;
function tap(c: ReturnType<typeof tableClient>, p: Vec2): void { const id = ++finger; c.down(id, p); c.up(id, p); }

/** Table à l'accueil, sans scénario. */
function lobby() {
  const c = tableClient('table');
  c.view.state!.phase = 'LOBBY';
  return c;
}

/** Installe l'état d'un scénario en cours sur la table simulée. */
function running(c: ReturnType<typeof tableClient>, patch: Partial<NonNullable<GameState['scenario']>> = {}) {
  const state = c.view.state!;
  state.phase = 'RACE';
  state.scenario = { id: 'N2', mode: 'demo', steps: ['n2-stock', 'n2-arme', 'n2-vol', 'n2-compris'], step: 0, finished: false, question: null, notice: {},
    teams: { A: { done: false, progress: [0, 0], aid: 0 }, B: { done: false, progress: [0, 0], aid: 0 } }, ...patch };
  return state;
}

section('Scénarios guidés : table');

test('the SCÉNARIOS button replaces TUTORIEL: it opens the menu and the hidden tutorial button sends nothing', () => {
  const c = lobby();
  tap(c, centre(START_TUTORIAL_BUTTON));
  assert.equal(c.sent.length, 0, 'le bouton TUTORIEL est désactivé par défaut');
  assert.equal(c.view.scenarioMenu.open, false);
  tap(c, centre(START_SCENARIO_BUTTON));
  assert.equal(c.view.scenarioMenu.open, true);
  assert.equal(c.sent.length, 0, 'ouvrir le menu ne lance rien');
  c.view.scenarioMenu.open = false;
  c.view.state!.tutorialButton = true;
  tap(c, centre(START_TUTORIAL_BUTTON));
  assert.deepEqual(c.sent.map(m => m.type), ['StartTutorial'], 'le réglage serveur le réactive');
});

test('the menu starts the touched scenario in the chosen mode, from either side of the table', () => {
  const c = lobby();
  tap(c, centre(START_SCENARIO_BUTTON));
  const index = SCENARIOS.findIndex(def => def.id === 'N2');
  tap(c, onSide(centre(scenarioCardRect(index)), false));
  assert.deepEqual(c.sent.pop(), { type: 'StartScenario', id: 'N2', mode: 'demo' });
  assert.equal(c.view.scenarioMenu.open, false);
  tap(c, centre(START_SCENARIO_BUTTON));
  tap(c, onSide(centre(SCENARIO_MODES[1].box), true));
  assert.equal(c.view.scenarioMenu.mode, 'eval');
  tap(c, onSide(centre(scenarioCardRect(index)), true));
  assert.deepEqual(c.sent.pop(), { type: 'StartScenario', id: 'N2', mode: 'eval' });
  tap(c, centre(START_SCENARIO_BUTTON));
  tap(c, onSide(centre(SCENARIO_BACK), true));
  assert.equal(c.view.scenarioMenu.open, false, 'RETOUR ferme le menu');
  assert.equal(c.sent.length, 0);
});

test('every scenario card fits in its half of the table and none overlaps another', () => {
  const rects = SCENARIOS.map((_, i) => scenarioCardRect(i));
  for (const r of rects) assert.ok(r.x >= -LOGICAL_W / 2 && r.x + r.w <= LOGICAL_W / 2 && r.y >= 100 && r.y + r.h <= LOGICAL_H / 2, 'carte dans sa moitié');
  rects.forEach((a, i) => rects.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'cartes séparées')));
});

test('during a demonstration the single card skips the watched team; in evaluation the table shows no button', () => {
  const c = tableClient('table');
  const state = running(c);
  const focus = scenarioFocus(state)!, spot = scenarioSkipCenter(state);
  tap(c, spot);
  assert.deepEqual(c.sent.pop(), { type: 'ScenarioControl', action: 'skip', team: focus.team });
  state.scenario!.mode = 'eval';
  tap(c, spot);
  assert.ok(!c.sent.some(m => m.type === 'ScenarioControl'), 'aucune indication ni bouton en évaluation');
});

test('only one station is watched at a time and the focus moves to the other team once the first has finished', () => {
  const state = running(tableClient('table'));
  const first = scenarioFocus(state)!;
  assert.ok(first.team === 'A' || first.team === 'B');
  state.scenario!.teams[first.team].done = true;
  const second = scenarioFocus(state)!;
  assert.notEqual(second.team, first.team, 'le regard passe à l’autre équipe');
  state.scenario!.teams[second.team].done = true;
  assert.equal(scenarioFocus(state), null, 'plus rien à regarder');
  state.scenario!.mode = 'eval';
  state.scenario!.teams.A.done = state.scenario!.teams.B.done = false;
  assert.equal(scenarioFocus(state), null, 'aucun poste désigné en évaluation');
});

test('a question asked on the table is answered by the touched choice for its team only', () => {
  const c = tableClient('table');
  const state = running(c, { mode: 'eval', question: { id: 'q', text: 'Quelle équipe a un bonus armé ?', choices: ['Cyan', 'Rose', 'Aucune'], team: 'A' as Team, device: 'table' } });
  tap(c, scenarioChoiceCenter('A', 3, 1));
  assert.deepEqual(c.sent.pop(), { type: 'ScenarioAnswer', team: 'A', choice: 1 });
  state.scenario!.question!.device = 'phone';
  tap(c, scenarioChoiceCenter('A', 3, 1));
  assert.ok(!c.sent.some(m => m.type === 'ScenarioAnswer'), 'une question de téléphone ne se répond pas sur la table');
});

test('a finished scenario shows one exit button that stops it and nothing else reacts', () => {
  const c = tableClient('table');
  running(c, { finished: true });
  tap(c, { x: LOGICAL_W / 2, y: LOGICAL_H / 2 });
  assert.deepEqual(c.sent.pop(), { type: 'ScenarioControl', action: 'stop' });
  tap(c, { x: 300, y: 300 });
  assert.equal(c.sent.length, 0);
});
