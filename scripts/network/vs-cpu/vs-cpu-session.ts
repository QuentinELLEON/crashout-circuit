/**
 * Vérifie le mode VS CPU sur le réseau : lancement depuis l'accueil par la table, places de l'IA fermées aux téléphones, humains sur téléphone, course jouée par l'IA et retour à l'accueil.
 * Liens : server/net/tableCommands.ts (StartVsCpu), server/net/GameServer.ts (JoinRejected), server/modes/cpu/vsCpuFlow.ts.
 * Lancé depuis les scripts npm de package.json (test:vs-cpu).
 */
import assert from 'node:assert/strict';
import { socketFixture } from '../socketFixture.js';

const fixture = await socketFixture();
try {
  const { game, client } = fixture;
  const [table, oz, pilot, copilot, intruder] = await Promise.all([client('table'), client('oz'), client('player'), client('player'), client('player')]);
  game.physics.stop();
  const state = game.getState();

  // 1 — Seule la table lance la partie, depuis l'accueil.
  for (const view of [oz, pilot]) { view.send({ type: 'StartVsCpu' }); await view.flush(); }
  assert.equal(state.phase, 'LOBBY', 'ni Oz ni un téléphone ne lancent le mode');
  table.send({ type: 'StartVsCpu' });
  await table.flush();
  assert.equal(state.phase, 'SETUP');
  assert.deepEqual(state.vsCpu, { team: 'B' });
  assert.deepEqual(state.seats['B-pilot'], { taken: true, connected: true, name: 'IA' });
  table.send({ type: 'StartVsCpu' });
  await table.flush();
  assert.equal(state.phase, 'SETUP', 'un second lancement est ignoré');

  // 2 — Les places de l'IA sont fermées aux téléphones ; celles de l'équipe humaine restent ouvertes.
  intruder.send({ type: 'Join', seat: 'B-pilot' });
  assert.equal((await intruder.receive('JoinRejected')).reason, 'seat-taken');
  intruder.send({ type: 'Join', seat: 'B-copilot' });
  assert.equal((await intruder.receive('JoinRejected', 1)).reason, 'seat-taken');
  table.send({ type: 'SetSeatDevice', seat: 'B-pilot', device: 'phone' });
  table.send({ type: 'SetSeatDevice', seat: 'A-pilot', device: 'phone' });
  table.send({ type: 'SetSeatDevice', seat: 'A-copilot', device: 'phone' });
  await table.flush();
  assert.equal(state.seatDevices['B-pilot'], 'table');
  table.send({ type: 'ConfirmSetup' });
  await table.flush();
  assert.equal(state.phase, 'SETUP', 'le départ attend les deux téléphones humains');
  pilot.send({ type: 'Join', seat: 'A-pilot' });
  copilot.send({ type: 'Join', seat: 'A-copilot' });
  await Promise.all([pilot.receive('Joined'), copilot.receive('Joined')]);

  // 3 — Le départ lance la course sur le circuit prédéfini, sans création de piste.
  table.send({ type: 'ConfirmSetup' });
  await table.flush();
  assert.equal(state.phase, 'RACE');
  assert.equal(state.track?.preset, true);
  assert.equal(state.soloTest, false);

  // 4 — L'IA roule seule, et aucun message humain ne la commande.
  const start = { ...state.cars.B.pos };
  const t = Date.now();
  state.sessionStartAt = t;
  for (let i = 0; i < 90; i++) game.physics.step(t + i * 1000 / 60);
  assert.ok(Math.hypot(state.cars.B.pos.x - start.x, state.cars.B.pos.y - start.y) > 30, 'la voiture IA avance');
  assert.ok(state.cars.B.speed > 20);
  state.cars.B.heldItem = 'boost';
  table.send({ type: 'PilotInput', team: 'B', steer: 1, throttle: 0 });
  table.send({ type: 'Power', team: 'B', role: 'copilot' });
  await table.flush();
  assert.equal(state.cars.B.itemArmed, false, 'la table n’arme pas le stock de l’IA');
  assert.ok(state.cars.B.speed > 20, 'ni ne la freine');
  state.cars.B.heldItem = null;

  // 5 — Retour à l'accueil : les places de l'IA sont rendues et un nouveau salon redevient possible.
  table.send({ type: 'Reset' });
  await table.flush();
  assert.equal(state.phase, 'LOBBY');
  assert.equal(state.vsCpu, null);
  assert.deepEqual(state.seats['B-pilot'], { taken: false, connected: false });
  intruder.send({ type: 'Join', seat: 'B-pilot' });
  assert.equal((await intruder.receive('Joined')).seat, 'B-pilot', 'la place est libre pour un joueur');
  console.log('VS CPU session: lancement, places IA fermées, course de l’IA et retour à l’accueil passés');
} finally {
  await fixture.close();
}
