/** Joue la course et les poses de deux équipages mobiles avec la table sur de vrais WebSockets. */
import assert from 'node:assert/strict';
import { SEAT_IDS } from '../../../client-shared/seatLabels.js';
import { generatePreset } from '../../../server/track/MapGenerator.js';
import { socketFixture, until } from '../socketFixture.js';

const fixture = await socketFixture();
const { client, game } = fixture;
type Player = Awaited<ReturnType<typeof client>>;
const state = game.getState();

/** Envoie une pose sans s'appuyer sur l'aperçu du navigateur. */
async function placeFromPhone(phone: Player) {
  const since = phone.messages.length;
  phone.send({ type: 'RemotePlacement', requestId: 1,
    target: { kind: 'tangible', id: 2, pos: { x: 1040, y: 460 }, angle: 0 } });
  return phone.receive('RemotePlacementResult', since);
}

try {
  const table = await client('table');
  table.send({ type: 'StartGame' });
  await table.flush();
  assert.equal(state.phase, 'SETUP');
  for (const seat of SEAT_IDS) table.send({ type: 'SetSeatDevice', seat, device: 'phone' });
  await table.flush();
  const seats = await Promise.all(SEAT_IDS.map(async seat => {
    const phone = await client('player');
    phone.send({ type: 'Join', seat });
    const joined = await phone.receive('Joined');
    assert.equal(joined.seat, seat);
    return { phone, token: joined.token };
  }));
  const [{ phone: pilot, token }, { phone: copilot }, , { phone: other }] = seats;
  table.send({ type: 'ConfirmSetup' });
  await table.flush();
  assert.equal(state.phase, 'MAP');
  game.rules.setTangiblePlacementMode('touch');
  game.rules.startRace(generatePreset(), false);
  state.sessionStartAt = Date.now() - 1000;
  state.cars.A.heldItem = 'boost';
  const car = state.cars.A;
  const before = { ...car.pos }, heading = car.angle;
  pilot.send({ type: 'PilotInput', steer: .45, throttle: 1 });
  pilot.send({ type: 'Power' });
  await pilot.flush();
  await until(() => (Math.hypot(car.pos.x - before.x, car.pos.y - before.y) > 3 && Math.abs(car.angle - heading) > .015)
    ? true : undefined, 'La voiture du pilote A doit tourner et avancer');
  assert.equal(car.itemArmed, false);
  pilot.ws.terminate();
  await until(() => state.seats['A-pilot'].connected ? undefined : true, 'La coupure du pilote doit libérer les entrées');
  assert.deepEqual(game.rules.inputs.A, { steer: 0, throttle: 0 });
  const resumed = await client('player');
  resumed.send({ type: 'Join', token });
  assert.equal((await resumed.receive('Joined')).seat, 'A-pilot');
  resumed.send({ type: 'PilotInput', steer: -.45, throttle: 1 });
  await resumed.flush();
  assert.ok(game.rules.inputs.A.steer < 0);

  copilot.send({ type: 'TangiblePrepare', id: 1 });
  await copilot.flush();
  const pending = state.tangiblePlacement;
  assert.equal(pending?.seat, 'A-copilot');
  table.send({ type: 'TangibleTouchPlaced', id: 1, token: pending?.token,
    a: { x: 900, y: 530 }, b: { x: 900, y: 610 } });
  await table.flush();
  assert.equal(state.tangibles[1].status, 'placed');
  const refused = await placeFromPhone(other);
  assert.ok(!refused.ok && refused.reason === 'disabled');
  copilot.send({ type: 'SetAccessibility', on: true });
  await copilot.flush();
  assert.ok((await placeFromPhone(copilot)).ok);
  assert.equal(state.tangibles[2].status, 'placed');

  for (const observer of [table, ...seats.map(seat => seat.phone), resumed]) {
    const states = observer.messages.filter(message => message.type === 'State');
    assert.ok(states.length);
    for (const view of states) {
      assert.ok(seats.every(seat => !JSON.stringify(view).includes(seat.token)), 'Un jeton est apparu dans State');
    }
  }
  console.log('✓ Quatre téléphones : conduite, reprise privée, pose tactile et pose accessible');
} finally {
  await fixture.close();
}
