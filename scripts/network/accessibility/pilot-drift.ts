/** Rejoue le geste de table et la direction du téléphone à travers leurs vraies connexions. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { config } from '../../../server/config.js';
import { nearestOnTrack } from '../../../server/geometry.js';
import { GestureRecognizer } from '../../../client-table/gesture/GestureRecognizer.js';
import { createView } from '../../../client-table/view.js';
import { socketFixture, until } from '../socketFixture.js';
import { DRIFT_CAR_STEP, DRIFT_SCENARIO } from '../../../server/protocol/pilotDrift.js';

class TableSurface extends EventTarget {
  getBoundingClientRect() { return { left: 0, top: 0, width: 1920, height: 1080 }; }
  setPointerCapture(): void {}
  touch(type: string, id: number, x: number, y: number): void {
    this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
      pointerId: id, clientX: x, clientY: y, pointerType: 'touch', button: 0, width: 1, height: 1,
    }));
  }
}

Object.assign(globalThis, { document: { getElementById: () => null } });
const fixture = await socketFixture();
const { game, client } = fixture, state = game.getState();
const [table, phone, opponent, otherTable] = await Promise.all([client('table'), client('player'), client('player'), client('table')]);
const surface = new TableSurface(), view = createView(Date.now);
const gestures = new GestureRecognizer(surface as unknown as HTMLCanvasElement, view, table.send);
const getDrift = () => state.cars.A.drift;
let now = Date.now();

/** Rejoint un vrai poste téléphone puis neutralise le compte à rebours. */
async function setup(): Promise<void> {
  game.physics.stop();
  phone.send({ type: 'Join', seat: 'A-pilot' });
  opponent.send({ type: 'Join', seat: 'B-pilot' });
  await Promise.all([phone.receive('Joined'), opponent.receive('Joined')]);
  game.rules.startRace(undefined, false);
  const car = state.cars.A;
  state.sessionStartAt = now - 1000;
  state.pickups.length = 0;
  car.pos = nearestOnTrack(car.pos, state.track!).closest;
  car.speed = 190;
  view.state = structuredClone(state);
}

/** Avance la simulation en gardant la direction reçue du téléphone. */
function step(count: number): void {
  for (let frame = 0; frame < count; frame++) {
    now += 1000 / config.physicsHz;
    game.physics.step(now);
  }
}

async function steer(player: typeof phone, direction: number): Promise<void> {
  player.send({ type: 'PilotInput', steer: direction, throttle: 1 });
  await player.flush();
  now = Math.max(now, game.rules.now);
}

async function grab(id: number): Promise<void> {
  const car = state.cars.A;
  view.state = structuredClone(state);
  surface.touch('pointerdown', id, car.pos.x, car.pos.y);
  surface.touch('pointermove', id, car.pos.x - 55 * Math.sin(car.angle), car.pos.y + 55 * Math.cos(car.angle));
  await table.flush();
}

try {
  await setup();
  const car = state.cars.A;
  phone.send({ type: 'PilotDrift', gesture: 88, action: 'start', at: car.pos });
  phone.send({ type: 'PilotDrift', gesture: 88, action: 'aim', at: { x: car.pos.x, y: car.pos.y + 65 } });
  await phone.flush();
  assert.equal(getDrift(), undefined, 'la prise doit venir de la table');
  await grab(1);
  assert.equal(getDrift()?.side, 1);
  otherTable.send({ type: 'PilotDrift', gesture: 1, action: 'end' });
  await otherTable.flush();
  assert.ok(getDrift(), 'un autre écran ne peut annuler la prise');
  await steer(opponent, 1);
  step(4);
  assert.equal(getDrift()?.progress, 0, 'le volant adverse ne charge pas la prise cyan');
  await steer(phone, -1);
  step(3);
  assert.equal(getDrift()?.progress, 0, 'la direction opposée ne charge pas');
  surface.touch('pointercancel', 1, car.pos.x, car.pos.y);
  await table.flush();
  assert.equal(car.drift, undefined);
  await grab(2);
  assert.ok(car.drift);
  // Le volant réel renouvelle ses commandes pendant le geste.
  for (let frame = 0; frame < Math.ceil(config.physicsHz * .28); frame++) {
    if (frame % 4 === 0) { await wait(4000 / config.physicsHz); await steer(phone, .35); }
    step(1);
  }
  assert.equal(car.drift, undefined);
  assert.equal(car.boostFrom, 'drift');
  assert.ok(car.boostUntil > now);
  assert.ok((car.driftReadyAt ?? 0) > now);
  await until(() => table.messages.find(msg => msg.type === 'Feedback' && msg.kind === 'driftBoost'), 'Relance absente sur table');
  surface.touch('pointerup', 2, car.pos.x, car.pos.y);
  await grab(3);
  assert.equal(car.drift, undefined, 'le délai de reprise bloque un deuxième drift');
  surface.touch('pointerup', 3, car.pos.x, car.pos.y);
  car.driftReadyAt = 0;
  await grab(4);
  assert.ok(car.drift);
  table.ws.terminate();
  await until(() => !car.drift || undefined, 'La prise survit à la déconnexion de la table');
} finally {
  gestures.releaseAll();
  await fixture.close();
}

/** Rejoue l'exercice avec le vrai poste téléphone, le détecteur de la table et le moteur de scénario. */
async function practice(): Promise<void> {
  const clean = await socketFixture();
  const { game, client } = clean, state = game.getState();
  const [table, phone] = await Promise.all([client('table'), client('player')]);
  const touch = new TableSurface(), view = createView(Date.now);
  const gestures = new GestureRecognizer(touch as unknown as HTMLCanvasElement, view, table.send);
  try {
    game.physics.stop();
    table.send({ type: 'StartScenario', id: DRIFT_SCENARIO, mode: 'demo' });
    await table.flush();
    assert.equal(state.phase, 'SETUP');
    assert.equal(state.seatDevices['A-pilot'], 'phone');
    table.send({ type: 'ConfirmSetup' });
    await table.flush();
    assert.equal(state.phase, 'SETUP', 'le téléphone est requis avant de lancer');
    phone.send({ type: 'Join', seat: 'A-pilot' });
    await phone.receive('Joined');
    table.send({ type: 'ConfirmSetup' });
    await table.flush();
    assert.equal(state.phase, 'RACE');
    await wait(Math.max(0, state.sessionStartAt - Date.now()) + 150);
    const start = Date.now();
    game.physics.step(start);
    assert.equal(state.scenario?.steps[state.scenario.step], DRIFT_CAR_STEP);
    assert.deepEqual(state.pickups, []);
    const car = state.cars.A;
    car.pos = nearestOnTrack(car.pos, state.track!).closest;
    car.speed = 190;
    view.state = structuredClone(state);
    const carPt = { ...car.pos };
    const side = { x: carPt.x - 55 * Math.sin(car.angle), y: carPt.y + 55 * Math.cos(car.angle) };
    touch.touch('pointerdown', 1, carPt.x - 75, carPt.y);
    touch.touch('pointermove', 1, side.x, side.y);
    touch.touch('pointerup', 1, side.x, side.y);
    await table.flush();
    assert.equal(car.drift, undefined, 'un glissé démarré hors du cercle est ignoré');
    touch.touch('pointerdown', 2, carPt.x, carPt.y);
    await table.flush();
    assert.ok(car.driftGripUntil, 'la prise de la voiture existe avant le glissé');
    touch.touch('pointermove', 2, side.x, side.y);
    await table.flush();
    assert.equal(state.cars.A.drift?.side, 1);
    assert.deepEqual(state.scenario?.teams.A.progress, [1, 0], 'la prise valide seulement la première attente');
    for (let frame = 1; frame <= Math.ceil(config.physicsHz * .30); frame++) {
      phone.send({ type: 'PilotInput', steer: .46, throttle: 1 });
      await phone.flush();
      game.physics.step(start + frame * 1000 / config.physicsHz);
    }
    assert.equal(car.boostFrom, 'drift');
    assert.deepEqual(state.scenario?.teams.A.progress, [1, 1], 'la relance réelle valide l’exercice');
    assert.ok(state.scenario?.validated);
  } finally {
    gestures.releaseAll();
    await clean.close();
  }
}
await practice();
console.log('✓ Drift table et téléphone : poste ciblé, direction, annulation, relance et exercice D1');
process.exit(0); // Les minuteurs du reconnaisseur de table restent actifs dans ce test sans page.
