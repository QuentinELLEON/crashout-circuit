/**
 * Vérifie l'écran copilote à partir des états reçus et des changements de visibilité.
 * Liens : client-phone/copilot/CopilotScreen.ts, client-shared/playerSession.ts.
 */
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { CopilotScreen } from '../../client-phone/copilot/CopilotScreen.js';
import { requestVibration } from '../../client-phone/copilot/pickupVibration.js';
import { PhoneSession } from '../../client-shared/playerSession.js';
import { createInitialState } from '../../server/rules/session/initialState.js';
import { generatePreset } from '../../server/track/MapGenerator.js';
import { COPILOT_ACCESSIBLE } from '../../server/scenarios/copilot/tutorials.js';
import type { ItemKind, Team } from '../../server/types.js';
import { matching, sockets, TestElement, TestSocket } from './phoneTestBrowser.js';
const document = Object.assign(new EventTarget(), {
  hidden: false, activeElement: null as TestElement | null, createElement: () => new TestElement(),
});
const stored = new Map<string, string>();
const vibrations: number[] = [];
const globals = globalThis as unknown as Record<string, unknown>;
const haptics = { vibrate: (duration: number) => { vibrations.push(duration); return true; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: haptics });
Object.assign(globals, {
  document,
  window: new EventTarget(),
  WebSocket: TestSocket,
  location: new URL('http://localhost/play?room=ABCDE&seat=A-copilot'),
  history: { replaceState: () => {} },
  sessionStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  },
  fetch: async () => new Response(JSON.stringify({ room: 'ABCDE' })),
});

const state = createInitialState();
state.phase = 'RACE';
state.tangiblePlacementMode = 'touch';
let socket: TestSocket;
const session = new PhoneSession(
  () => { if (session.state) screen.update(session.state); },
  'A-copilot',
);
const screen = new CopilotScreen(session, 'A-copilot');
const elements = (screen.root as unknown as TestElement).children;
const elementWith = (className: string) => matching(screen.root as unknown as TestElement, el => el.className === className)!;
const station = elements.flatMap(element => element.children).find(element => element.className === 'copilot-station')!.children;
const controls = station.find(element => element.className === 'copilot-controls')!;
const stationButtons = controls.children.flatMap(control => control.children);
const power = stationButtons.find(element => element.attributes.get('aria-label')?.startsWith('POWER'))!;
const repair = stationButtons.find(element => element.attributes.get('aria-label') === 'Maintenir pour réparer')!;
const stock = station.find(element => element.id === 'copilot-stock')!;
const pickupAlert = station.find(element => element.className === 'pickup-alert')!;
const actionStatus = station.find(element => element.className === 'copilot-action')!;

/** Transmet au client le dernier état reçu du serveur et son horodatage. */
function snapshot(t = Date.now()): void { socket.receive({ type: 'State', state, t }); }

/** Publie un nouvel état après un ramassage, comme le serveur en course. */
function pickup(team: Team, kind: ItemKind, delayedAt?: number): void {
  mock.timers.tick(5);
  state.cars[team].heldItem = kind;
  state.cars[team].lastPickup = { kind, at: delayedAt ?? Date.now() };
  snapshot();
}

/** Simule le passage de la page en arrière-plan ou son retour au premier plan. */
function setHidden(hidden: boolean): void {
  document.hidden = hidden;
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Vérifie le filtrage des alertes et le retour visuel en l'absence de vibration. */
async function checkPickups(): Promise<void> {
  await session.open('ABCDE');
  socket = sockets.at(-1)!;
  snapshot();
  pickup('A', 'boost');
  assert.equal(pickupAlert.textContent, '', 'la place doit être confirmée');
  socket.receive({ type: 'Joined', seat: 'A-copilot', token: 'seat-token' });
  state.cars.B.itemArmed = true;
  snapshot();
  pickup('B', 'slingshot');
  assert.equal(pickupAlert.textContent, '', 'l’équipe adverse ne déclenche pas de signal');
  pickup('A', 'boost');
  snapshot();
  assert.deepEqual(vibrations, [150], 'un seul signal même quand le serveur répète cet état');
  assert.match(pickupAlert.textContent, /Bonus ramassé.*Boost/);
  assert.match(stock.textContent, /Boost en stock.*adverse/);
  assert.equal(power.disabled, true);
  state.cars.B.itemArmed = false;
  snapshot();
  assert.equal(power.disabled, false);
  assert.deepEqual(vibrations, [150], 'le déblocage de POWER ne rejoue pas le signal');

  setHidden(true);
  pickup('A', 'slingshot');
  setHidden(false);
  pickup('A', 'slingshot', Date.now() - 1_000);
  assert.equal(pickupAlert.textContent, '');
  assert.deepEqual(vibrations, [150], 'aucun signal ne doit être rejoué au retour');

  state.tangiblePlacement = { id: 2, token: 1, expiresAt: Date.now() + 20_000 };
  snapshot();
  pickup('A', 'slingshot');
  assert.deepEqual(vibrations, [150, 150], 'la pose ne suspend que les commandes, pas l’alerte');
  assert.equal(power.disabled, true);
  assert.match(stock.textContent, /Pose en cours/);
  Object.defineProperty(globalThis, 'navigator', { value: {} });
  assert.equal(requestVibration(500), 'unavailable');
  pickup('A', 'slingshot');
  assert.match(pickupAlert.textContent, /Bonus ramassé.*Lance-pierre/);
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: () => false } });
  assert.equal(requestVibration(500), 'refused');
  Object.defineProperty(globalThis, 'navigator', { value: haptics });
  state.tangiblePlacement = null;
  state.cars.A.heldItem = 'boost';
  snapshot();
}

/** Vérifie l'attente d'une confirmation, la réparation et la reprise d'une connexion. */
async function checkCommandsAndResume(): Promise<void> {
  power.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'Power');
  assert.match(actionStatus.textContent, /confirmation/);
  assert.equal(power.disabled, true);
  mock.timers.tick(999);
  assert.equal(power.disabled, true);
  mock.timers.tick(1);
  assert.equal(actionStatus.textContent, '');
  assert.equal(power.disabled, false);
  power.dispatchEvent(new Event('click'));
  state.cars.A.itemArmed = true;
  state.cars.A.itemArmVersion++;
  snapshot();
  assert.equal(actionStatus.textContent, '');
  assert.match(stock.textContent, /Boost armé/);

  repair.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 1, button: 0 }));
  assert.equal(socket.sent.at(-1)?.on, true);
  repair.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 1 }));
  assert.equal(socket.sent.at(-1)?.on, false);
  repair.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 1, button: 0 }));
  setHidden(true);
  assert.equal(socket.sent.at(-1)?.on, false);
  setHidden(false);

  socket.close();
  assert.equal(repair.disabled, true);
  mock.timers.tick(2_000);
  await Promise.resolve();
  socket = sockets.at(-1)!;
  assert.equal(socket.sent.at(-1)?.token, 'seat-token');
  snapshot();
  pickup('A', 'boost');
  socket.receive({ type: 'Joined', seat: 'A-copilot', token: 'seat-token' });
  assert.equal(pickupAlert.textContent, '');
  assert.match(stock.textContent, /Boost armé/);
  assert.deepEqual(vibrations, [150, 150], 'un ancien stock ne déclenche pas de vibration à la reprise');
}

/** Vérifie que POWER confirme le boost du public sans modifier le bonus déjà armé. */
function checkAudienceBoost(): void {
  const car = state.cars.A;
  car.audience = { boostExpiries: [12], challenges: 0, challenge: null, blurPending: 0, blurUntil: 0 };
  snapshot();
  assert.equal(power.disabled, false);
  assert.match(power.getAttribute('aria-label') ?? '', /Activer le boost du public/);
  power.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'Power');
  assert.match(actionStatus.textContent, /confirmation/);
  car.audience.boostExpiries.shift();
  car.boostUntil = Date.now() + 1000;
  snapshot();
  assert.equal(actionStatus.textContent, '');
  assert.equal(car.itemArmed, true);
  assert.equal(power.disabled, true);
}

/** Vérifie l'annonce, le retour de la table et le contrôle d'un objet posé. */
function checkTangibleControls(): void {
  const cards = elementWith('tangible-cards');
  const wall = cards.children.find(element => element.children[0]?.textContent === 'Mur')!;
  const actions = wall.children[2].children;
  const [prepare, activate, remove] = actions;
  assert.equal(prepare.hidden, false);
  assert.equal(activate.hidden, true);
  assert.equal(remove.hidden, true);
  prepare.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'TangiblePrepare');
  state.tangiblePlacement = { id: 1, seat: 'A-copilot', token: 1, expiresAt: Date.now() + 20_000 };
  snapshot();
  assert.equal(prepare.disabled, true);
  const prompt = cards.children[0];
  assert.equal(prompt.hidden, false);
  prompt.children.at(-1)!.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'TangiblePlacementCancel');
  state.tangiblePlacement = null;
  state.tangibles[1] = { x: .5, y: .5, angle: 0, status: 'placed', kind: 'wall', active: false, team: null, dockTeam: null };
  snapshot();
  assert.equal(prepare.hidden, true);
  assert.equal(activate.hidden, false);
  activate.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'TangibleControl');
  assert.equal(socket.sent.at(-1)?.id, 1);
  state.tangibles[1].active = true;
  snapshot();
}

/** Vérifie l'ouverture de la carte et une pose utilisable au clavier depuis le curseur. */
function checkAccessiblePlacement(): void {
  const section = elementWith('accessible-placement');
  const [dialog] = section.children;
  const sling = elementWith('copilot-sling');
  const toggle = elementWith('accessibility-switch').children[0] as TestElement & { checked: boolean };
  assert.equal(dialog.open, false);
  assert.equal(sling.hidden, false);
  toggle.checked = true;
  toggle.dispatchEvent(new Event('change'));
  assert.equal(socket.sent.at(-1)?.type, 'SetAccessibility');
  assert.equal(socket.sent.at(-1)?.on, true);
  assert.equal(dialog.open, false, 'le serveur doit confirmer le mode');
  state.seats['A-copilot'].accessible = true;
  state.track = generatePreset();
  state.wideTable = true;
  snapshot();
  assert.equal(dialog.open, true);
  assert.equal(sling.hidden, true);
  const menu = matching(dialog, child => child.className === 'screen-menu')!;
  assert.equal(menu.hidden, false, 'les réglages restent visibles sans adresse HTTPS');
  const [trigger, settings] = menu.children;
  trigger.dispatchEvent(new Event('click'));
  const upgrade = matching(settings, el => el.textContent === 'Activer le gyroscope en HTTPS' && !el.hidden)!;
  assert.equal(upgrade.disabled, true);
  assert.ok(matching(settings, el => el.textContent.includes('npm run start:local')));
  matching(settings, el => el.textContent === 'Fermer')!.dispatchEvent(new Event('click'));
  assert.ok(dialog.children.some(child => child.className === 'copilot-station'));

  const tools = matching(dialog, child => child.children.some(button => button.textContent === 'Mur'))!;
  assert.deepEqual(tools.children.map(button => button.textContent), ['Mur', 'Pilier 1', 'Pilier 2']);
  tools.children.find(element => element.textContent === 'Mur')!.dispatchEvent(new Event('click'));
  const precision = matching(dialog, child => child.children[0]?.textContent === 'Viser avec les commandes')!;
  precision.open = true;
  precision.dispatchEvent(new Event('toggle'));
  const position = precision.children[1].children[1] as TestElement & { value: string };
  position.value = '50';
  position.dispatchEvent(new Event('input'));
  const actions = matching(dialog, child => child.children.some(button => button.textContent === 'Confirmer'))!;
  assert.equal(actions.children[0].disabled, false);
  actions.children[0].focus();
  actions.children[0].dispatchEvent(new Event('click'));
  const sent = socket.sent.at(-1)!;
  assert.equal(sent.type, 'RemotePlacement');
  assert.equal(actions.children[0].disabled, true);
  socket.receive({ type: 'RemotePlacementResult', requestId: sent.requestId, ok: true });
  assert.ok(matching(dialog, child => child.textContent.includes('Action confirmée')));
  assert.equal(document.activeElement?.textContent, 'Mur');
  state.cars.A.heldItem = 'boost';
  state.cars.A.itemArmed = true;
  state.cars.A.itemArmVersion++;
  snapshot();
  assert.match(matching(dialog, child => child.className === 'placement-instruction')!.textContent, /zone de boost/);
  assert.equal(precision.hidden, false, 'le boost armé devient actif sans choix supplémentaire');
  state.cars.A.heldItem = 'slingshot';
  state.cars.A.itemArmVersion++;
  snapshot();
  assert.match(matching(dialog, child => child.className === 'placement-instruction')!.textContent, /direction du tir/);
  assert.equal(actions.children[0].hidden, true, 'le geste au lance-pierre ne propose pas de bouton de confirmation');
  precision.open = true;
  precision.dispatchEvent(new Event('toggle'));
  assert.equal(actions.children[0].hidden, false, 'la confirmation reste accessible dans la visée manuelle');
  const exit = matching(dialog, el => el.textContent === 'Mode classique')!;
  exit.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'SetAccessibility');
  assert.equal(socket.sent.at(-1)?.on, false);
  assert.equal(dialog.open, true, 'la carte attend la confirmation du serveur');
  state.seats['A-copilot'].accessible = false;
  snapshot();
  assert.equal(dialog.open, false);
  assert.equal(sling.hidden, false);
  assert.ok(elements.flatMap(element => element.children).some(child => child.className === 'copilot-station'));
}

/** Le panneau d'un tutoriel reste utilisable au-dessus de la vraie carte modale. */
function checkGuideOnMap(): void {
  state.seats['A-copilot'].accessible = true;
  const steps = COPILOT_ACCESSIBLE.steps.map(step => step.id);
  state.scenario = {
    id: 'T2', mode: 'demo', steps, step: steps.indexOf('place-wall'), finished: false, question: null, notice: {},
    teams: { A: { done: false, progress: [0], aid: 0 }, B: { done: false, progress: [0], aid: 0 } },
    guide: { seat: 'A-copilot', ready: true, pausedAt: Date.now() },
  };
  snapshot();
  const [dialog] = elementWith('accessible-placement').children;
  const panel = matching(dialog, el => el.className === 'scenario-panel')!;
  const wall = matching(dialog, el => el.textContent === 'Mur')!;
  assert.equal(panel.hidden, false);
  assert.ok(matching(panel, el => el.textContent.toLowerCase().includes('tracez un segment')));
  assert.equal(matching(panel, el => el.textContent === 'Essayer'), undefined);
  assert.equal(wall.disabled, false);
  wall.dispatchEvent(new Event('click'));
  const precision = matching(dialog, el => el.children[0]?.textContent === 'Viser avec les commandes')!;
  precision.open = true;
  precision.dispatchEvent(new Event('toggle'));
  const position = precision.children[1].children[1] as TestElement & { value: string };
  position.value = '50';
  position.dispatchEvent(new Event('input'));
  const confirm = matching(dialog, el => el.textContent === 'Confirmer')!;
  assert.equal(confirm.disabled, false);
  confirm.dispatchEvent(new Event('click'));
  assert.equal(socket.sent.at(-1)?.type, 'RemotePlacement', 'la pose est envoyée directement pendant l’arrêt');
}

mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
try {
  await checkPickups();
  await checkCommandsAndResume();
  checkAudienceBoost();
  checkTangibleControls();
  checkAccessiblePlacement();
  checkGuideOnMap();
  assert.equal(requestVibration(500), 'accepted');
  assert.equal(vibrations.at(-1), 500, 'le test manuel permet de sentir une impulsion plus longue');
  console.log('✓ Téléphone copilote : vibration au ramassage, signal visuel, reprise et confirmation des commandes');
} finally {
  screen.close();
  session.suspend();
  mock.timers.reset();
}
