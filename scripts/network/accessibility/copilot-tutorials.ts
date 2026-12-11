/** Joue les deux tutoriels en WebSocket, avec les commandes des postes réels. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { config } from '../../../server/config.js';
import { nearestOnTrack } from '../../../server/geometry.js';
import { nearestStationTeam } from '../../../server/layout.js';
import { CAR_RADIUS } from '../../../server/rules/GameRules.js';
import type { GameState, ItemKind, RemotePlacementTarget, SeatId, Team } from '../../../server/types.js';
import { socketFixture, until } from '../socketFixture.js';

type Fixture = Awaited<ReturnType<typeof socketFixture>>;
type Client = Awaited<ReturnType<Fixture['client']>>;
const current = (s: GameState) => s.scenario?.steps[s.scenario.step];

/** La course attend le geste réel décrit par la consigne. */
function expectHold(s: GameState, step: string): void {
  assert.equal(current(s), step);
  assert.notEqual(s.scenario!.guide!.pausedAt, undefined);
}

/** Connecte un téléphone et vérifie le poste effectivement réservé. */
async function join(phone: Client, seat: SeatId): Promise<void> {
  phone.send({ type: 'Join', seat });
  assert.equal((await phone.receive('Joined')).seat, seat);
}

/** Pose un ramassable sous la voiture pour rejouer la vraie règle de collecte. */
function collect(game: Fixture['game'], team: Team, kind: ItemKind): void {
  const s = game.getState(), car = s.cars[team];
  car.respawnUntil = 0;
  s.pickups = [{ id: 0, pos: { ...car.pos }, kind, respawnAt: 0 }];
  game.rules.afterMove(team, car.pos, Date.now());
  assert.equal(current(s), `arm-${kind}`);
}

/** Procède à une vraie requête de positionnement et attend sa confirmation privée. */
async function place(phone: Client, target: RemotePlacementTarget, requestId: number): Promise<void> {
  const since = phone.messages.length;
  phone.send({ type: 'RemotePlacement', requestId, target });
  const result = await phone.receive('RemotePlacementResult', since);
  assert.ok(result.ok, result.ok ? '' : result.reason);
}

/** Valide le franchissement avec les collisions de la vraie zone. */
function crossBoost(game: Fixture['game'], team: Team): void {
  const s = game.getState(), gate = s.boostGates.find(value => value.team === team)!;
  assert.ok(gate?.dir, 'une zone orientée doit avoir été posée');
  const mid = { x: (gate.a.x + gate.b.x) / 2, y: (gate.a.y + gate.b.y) / 2 };
  const prev = { x: mid.x - gate.dir.x * 80, y: mid.y - gate.dir.y * 80 };
  s.cars[team].pos = { x: mid.x + gate.dir.x * 30, y: mid.y + gate.dir.y * 30 };
  game.rules.afterMove(team, prev, Date.now());
  assert.equal(current(s), 'repair');
}

/** Répare avec l'acteur pilote et le vrai appui maintenu du copilote. */
async function repair(game: Fixture['game'], phone: Client, team: Team): Promise<void> {
  const s = game.getState();
  const car = s.cars[team], start = { ...car.pos };
  assert.equal(car.disabled, false, 'la voiture peut rouler avant le choc');
  assert.equal(s.scenario!.guide!.pausedAt, undefined, 'la course continue jusqu’au contact avec le bord');
  for (let i = 0; i < config.physicsHz * 3 && !car.disabled; i++) game.physics.step(Date.now());
  assert.equal(s.cars[team].disabled, true);
  assert.notDeepEqual(car.pos, start, 'le véhicule s’est déplacé avant la panne');
  const hit = nearestOnTrack(car.pos, s.track!);
  assert.ok(hit.distance >= hit.halfWidth - CAR_RADIUS, 'la panne provient du contact avec le bord');
  assert.equal(s.cars[team === 'A' ? 'B' : 'A'].disabled, false);
  expectHold(s, 'repair');
  assert.equal(s.repairPads[`${team}-pilot`].held, false);
  assert.equal(s.repairPads[`${team}-copilot`].held, false);
  assert.equal(s.repairProgress[team], 0);
  phone.send({ type: 'PadHold', on: true });
  await phone.flush();
  game.physics.step(Date.now());
  assert.equal(s.repairPads[`${team}-pilot`].held, true);
  assert.equal(s.repairPads[`${team}-copilot`].held, true, 'le premier appui est conservé');
  for (let i = 0; i <= config.repairHoldS * config.physicsHz; i++) game.physics.step(Date.now());
  assert.equal(s.cars[team].disabled, false);
  phone.send({ type: 'PadHold', on: false });
  await phone.flush();
}

/** T1 attend le QR, fige au ramassage et se termine sur le tir hybride. */
async function classic(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { game } = fixture, s = game.getState(), table = await fixture.client('table');
    table.send({ type: 'StartScenario', id: 'T1', mode: 'demo' });
    await table.flush();
    assert.equal(s.phase, 'SETUP');
    assert.equal(s.scenario!.guide!.seat, 'A-copilot');
    assert.equal(s.seatDevices['A-copilot'], 'phone');
    const phone = await fixture.client('player');
    await join(phone, 'A-copilot');
    await until(() => s.phase === 'RACE' ? true : undefined, 'Le téléphone doit lancer le circuit prédéfini');
    assert.deepEqual(s.tangibles, {}, 'le mode classique ne charge aucun objet tangible');
    s.sessionStartAt = Date.now() - 1;
    const deadline = Date.now() + 12000;
    while (current(s) !== 'arm-boost') {
      assert.ok(Date.now() < deadline, 'Le pilote automatique doit trouver le boost');
      await wait(20);
    }
    const frozenAt = s.scenario!.guide!.pausedAt, pos = { ...s.cars.A.pos }, checkpoint = s.cars.A.checkpointIndex;
    assert.notEqual(frozenAt, undefined);
    assert.equal(s.phase, 'RACE');
    phone.send({ type: 'PadHold', on: true });
    await phone.flush();
    await wait(60);
    assert.equal(s.scenario!.guide!.pausedAt, frozenAt, 'un geste hors consigne ne reprend pas la course');
    assert.deepEqual(s.cars.A.pos, pos);
    assert.equal(s.cars.A.checkpointIndex, checkpoint);
    assert.ok(phone.messages.some(msg => msg.type === 'Feedback' && msg.kind === 'pickup'));
    game.physics.stop();
    await classicBoost(game, table, phone);
    await repair(game, phone, 'A');
    await hybridShot(game, table, phone);
    assert.ok(s.scenario!.finished);
    assert.ok(game.rules.scenario!.log.some(row => row.kind === 'hold'));
    assert.ok(game.rules.scenario!.log.some(row => row.kind === 'try'));
  } finally { await fixture.close(); }
}

/** Le boost classique est créé sur table et se valide en roulant dans la zone. */
async function classicBoost(game: Fixture['game'], table: Client, phone: Client): Promise<void> {
  const s = game.getState();
  expectHold(s, 'arm-boost');
  phone.send({ type: 'Power' });
  await phone.flush();
  expectHold(s, 'use-boost');
  const p = s.track!.centerline.find(point => point.x > 720 && point.x < 1350 && point.y > 620)!;
  const a = { x: p.x, y: p.y - 65 }, b = { x: p.x, y: p.y + 65 };
  const team = nearestStationTeam(p);
  assert.equal(team, 'B', 'ce tronçon est du côté rose, même si le copilote guidé est cyan');
  table.send({ type: 'BoostGate', team, a, b });
  await table.flush();
  assert.equal(current(s), 'use-boost', 'la pose seule ne valide pas le boost');
  assert.equal(s.scenario!.guide!.pausedAt, undefined, 'la pose reprend la course sans autre commande');
  assert.equal(s.boostGates[0]?.team, 'A', 'le boost du tutoriel reste à l’équipe guidée');
  crossBoost(game, 'A');
}

/** Un tir entièrement sur la table ne peut pas consommer la tentative demandée sur le téléphone. */
async function hybridShot(game: Fixture['game'], table: Client, phone: Client): Promise<void> {
  const s = game.getState();
  collect(game, 'A', 'slingshot');
  expectHold(s, 'arm-slingshot');
  phone.send({ type: 'Power' });
  await phone.flush();
  expectHold(s, 'shoot');
  table.send({ type: 'Slingshot', team: 'A', anchor: { x: 900, y: 540 }, pouch: { x: 900, y: 730 } });
  await table.flush();
  assert.equal(s.cars.A.itemArmed, true);
  table.send({ type: 'SlingshotFork', team: 'A', version: s.cars.A.itemArmVersion, offer: 1,
    anchors: [{ x: 840, y: 540 }, { x: 960, y: 540 }] });
  await table.flush();
  const id = s.hybridSlingshot!.id;
  phone.send({ type: 'PhoneSlingshot', id, action: 'start' });
  phone.send({ type: 'PhoneSlingshot', id, action: 'release', drag: { x: 0, y: 1 } });
  await phone.flush();
  assert.equal(current(s), 'shoot', 'laisser la pierre voler avant la consigne suivante');
  game.rules.updateStones(s.stones[0].impactAt);
  assert.equal(s.arcs.length, 0);
  assert.ok(s.scenario!.finished, 'le parcours classique se termine après le tir');
}

/** T2 accepte la carte du poste rose, y compris le refus local du mur suivi d'une correction. */
async function accessible(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { game } = fixture, s = game.getState(), table = await fixture.client('table'), phone = await fixture.client('player');
    await join(phone, 'B-copilot');
    game.physics.stop();
    table.send({ type: 'StartScenario', id: 'T2', mode: 'demo' });
    await table.flush();
    assert.equal(s.scenario!.guide!.seat, 'B-copilot');
    assert.equal(s.seats['B-copilot'].accessible, true);
    s.sessionStartAt = Date.now() - 1;
    game.physics.step(Date.now());
    collect(game, 'B', 'boost');
    expectHold(s, 'arm-boost');
    phone.send({ type: 'Power' });
    await phone.flush();
    expectHold(s, 'use-boost');
    await place(phone, { kind: 'boost', arm: { team: 'B', version: s.cars.B.itemArmVersion },
      pos: s.track!.centerline[12], angle: 90, width: 140 }, 1);
    crossBoost(game, 'B');
    await repair(game, phone, 'B');
    await mapObjects(game, phone);
    collect(game, 'B', 'slingshot');
    expectHold(s, 'arm-slingshot');
    phone.send({ type: 'Power' });
    await phone.flush();
    expectHold(s, 'shoot');
    await place(phone, { kind: 'slingshot', arm: { team: 'B', version: s.cars.B.itemArmVersion },
      pos: { x: 860, y: 520 }, angle: 0, power: .6 }, 7);
    assert.equal(s.scenario!.finished, false, 'la trajectoire a le temps de s’afficher');
    game.rules.updateStones(s.stones[0].impactAt);
    assert.ok(s.scenario!.finished);
  } finally { await fixture.close(); }
}

/** Le retrait réel du mur ouvre l'exercice des piliers. */
async function mapObjects(game: Fixture['game'], phone: Client): Promise<void> {
  const s = game.getState();
  const wall: RemotePlacementTarget = { kind: 'tangible', id: 1, pos: { x: 900, y: 530 }, angle: 45 };
  expectHold(s, 'place-wall');
  await place(phone, wall, 2);
  expectHold(s, 'remove-wall');
  phone.send({ type: 'TangibleRemoved', id: 2 });
  await phone.flush();
  expectHold(s, 'remove-wall');
  phone.send({ type: 'TangibleRemoved', id: 1 });
  await phone.flush();
  assert.equal(s.tangibles[1].status, 'parked');
  assert.equal(s.walls.length, 0);
  expectHold(s, 'make-arc');
  await place(phone, { ...wall, id: 2, pos: { x: 970, y: 530 } }, 5);
  await place(phone, { ...wall, id: 3, pos: { x: 1100, y: 530 } }, 6);
  assert.equal(current(s), 'collect-slingshot');
  assert.ok(s.arcs.length);
}

/** Exécute les parcours mobiles dans la suite de scénarios réseau. */
export async function playCopilotTutorials(): Promise<void> {
  await classic();
  console.log('✓ Tutoriel copilote classique : reprise au geste, boost, réparation et tir hybride');
  await accessible();
  console.log('✓ Tutoriel copilote accessibilité : zone, réparation, retrait du mur, arc et tir depuis la carte');
}
