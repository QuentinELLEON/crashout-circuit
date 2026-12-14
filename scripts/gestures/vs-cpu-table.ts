/**
 * Vérifie les touchers du mode VS CPU sur la table : bouton de l'accueil, fiches de l'ordinateur sans choix d'appareil, départ de la préparation.
 * Liens : client-table/gesture/contactDown.ts, client-table/setup/setupLayout.ts, client-table/renderer/rendererButtons.ts.
 * Lancé depuis les scripts npm de package.json (test:vs-cpu).
 */
import assert from 'node:assert/strict';
import { GestureRecognizer } from '../../client-table/gesture/GestureRecognizer.js';
import { createView } from '../../client-table/view.js';
import { createInitialState } from '../../server/rules/GameRules.js';
import { START_VSCPU_BUTTON, START_TABLE_BUTTON, START_PC_BUTTON, START_SCENARIO_BUTTON, START_TUTORIAL_BUTTON } from '../../client-table/renderer/rendererButtons.js';
import { SEAT_CARDS, SETUP_START, tileRect } from '../../client-table/setup/setupLayout.js';
import type { GameState, SeatId } from '../../server/types.js';

/** Prépare une table dans la phase demandée et renvoie un doigt qui touche puis lève à un point donné. */
function table(phase: GameState['phase']) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const canvas = {
    addEventListener: (name: string, handler: (e: unknown) => void) => { handlers[name] = handler; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
    setPointerCapture: () => {},
  };
  const view = createView(() => Date.now());
  const state = createInitialState();
  state.phase = phase;
  view.state = state;
  const sent: Array<Record<string, unknown>> = [];
  const recognizer = new GestureRecognizer(canvas as never, view, message => sent.push(message));
  recognizer.connectWiimote = () => {};
  let id = 0;
  const tap = (x: number, y: number) => {
    id++;
    const event = (type: string) => ({ type, pointerId: id, clientX: x, clientY: y, pointerType: 'touch', width: 1, height: 1, timeStamp: Date.now(), preventDefault() {} });
    handlers.pointerdown(event('pointerdown'));
    handlers.pointerup(event('pointerup'));
  };
  return { state, sent, tap };
}

/** Renvoie le centre d'un rectangle de la table. */
const middle = (b: { x: number; y: number; w: number; h: number }) => [b.x + b.w / 2, b.y + b.h / 2] as const;
/** Renvoie le centre du choix d'appareil d'une fiche, dans le repère de la table. */
function tileCentre(seat: SeatId, device: 'table' | 'phone'): readonly [number, number] {
  const { cx, cy, rot } = SEAT_CARDS[seat], t = tileRect(seat, device), lx = t.x + t.w / 2, ly = t.y + t.h / 2;
  return [cx + lx * Math.cos(rot) - ly * Math.sin(rot), cy + lx * Math.sin(rot) + ly * Math.cos(rot)];
}

/** Les boutons de l'accueil ne se chevauchent pas. */
const buttons = [START_SCENARIO_BUTTON, START_TABLE_BUTTON, START_VSCPU_BUTTON, START_PC_BUTTON, START_TUTORIAL_BUTTON];
for (const [i, a] of buttons.entries()) for (const b of buttons.slice(i + 1)) {
  assert.ok(a.y + a.h <= b.y || b.y + b.h <= a.y, 'deux boutons de l’accueil se recouvrent');
}
assert.ok(buttons.every(b => b.y + b.h <= 1080), 'tous les boutons tiennent sur la table');

// Accueil : le bouton VS CPU lance la préparation contre l'ordinateur ; il n'existe pas en essai solo.
const lobby = table('LOBBY');
lobby.tap(...middle(START_VSCPU_BUTTON));
assert.deepEqual(lobby.sent, [{ type: 'StartVsCpu' }]);
const solo = table('LOBBY');
solo.state.soloTest = true;
solo.tap(...middle(START_VSCPU_BUTTON));
assert.deepEqual(solo.sent, [], 'pas de VS CPU pendant l’essai solo');
const course = table('LOBBY');
course.tap(...middle(START_TABLE_BUTTON));
assert.deepEqual(course.sent, [{ type: 'StartGame', mode: 'table' }], 'COURSE lance toujours une partie à deux équipes humaines');
console.log('  ✓ le bouton VS CPU de l’accueil envoie StartVsCpu et laisse COURSE intact');

// Préparation : l'ordinateur n'a pas de choix d'appareil, l'équipe humaine garde les siens.
const setup = table('SETUP');
setup.state.vsCpu = { team: 'B' };
for (const seat of ['B-pilot', 'B-copilot'] as const) {
  setup.state.seats[seat] = { taken: true, connected: true, name: 'IA' };
  for (const device of ['table', 'phone'] as const) setup.tap(...tileCentre(seat, device));
}
assert.deepEqual(setup.sent, [], 'les fiches de l’IA ne proposent aucun appareil');
setup.tap(...tileCentre('A-copilot', 'phone'));
assert.deepEqual(setup.sent, [{ type: 'SetSeatDevice', seat: 'A-copilot', device: 'phone' }]);
setup.sent.length = 0;
setup.tap(...middle(SETUP_START));
assert.deepEqual(setup.sent, [{ type: 'ConfirmSetup' }], 'le départ ne dépend que des joueurs humains');
console.log('  ✓ la préparation ferme les fiches de l’IA, garde celles des humains et lance la course');
process.exit(0);
