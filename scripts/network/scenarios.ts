/**
 * Vérifie, sur de vrais WebSockets, les scénarios N1, N2, N3 et N6 joués à plusieurs rôles : la table lance le scénario,
 * quatre téléphones jouent leur poste et chaque étape n'avance que sur l'événement réseau ou de jeu qui la valide.
 * Liens : scripts/network/socketFixture.ts, server/scenarios/ScenarioEngine.ts, server/net/GameServer.ts.
 */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import type { SeatId, Team } from '../../server/types.js';
import { socketFixture } from './socketFixture.js';
import { playCopilotTutorials } from './accessibility/copilot-tutorials.js';

const SEATS: SeatId[] = ['A-pilot', 'A-copilot', 'B-pilot', 'B-copilot'];
type Fixture = Awaited<ReturnType<typeof socketFixture>>;
type Player = Awaited<ReturnType<Fixture['client']>>;

/** Attend une condition de l'état serveur avec un délai adapté aux feux de départ réels. */
async function waitFor(read: () => boolean, what: string, ms = 9000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!read()) {
    assert.ok(Date.now() < deadline, `${what} non atteint`);
    await wait(20);
  }
}

/** Ouvre la table et les quatre téléphones, chacun sur son poste, et renvoie aussi les jetons de reprise. */
async function lobby(fixture: Fixture) {
  const table = await fixture.client('table');
  const phones = {} as Record<SeatId, Player>;
  const tokens = {} as Record<SeatId, string>;
  for (const seat of SEATS) {
    phones[seat] = await fixture.client('player');
    phones[seat].send({ type: 'Join', seat });
    tokens[seat] = (await phones[seat].receive('Joined')).token;
  }
  return { table, phones, tokens };
}

/** Identifiant de l'étape courante côté serveur. */
const current = (fixture: Fixture): string | null => {
  const sc = fixture.game.getState().scenario;
  return sc ? sc.steps[sc.step] ?? null : null;
};

/** Attend que le scénario soit sur l'étape donnée, sinon échoue en nommant l'étape où il est resté. */
const onStep = (fixture: Fixture, id: string) => waitFor(() => current(fixture) === id, `étape ${id} (reste sur ${current(fixture)})`);

/** Attend la fin des feux de départ de la course. */
async function raceGo(fixture: Fixture): Promise<void> {
  await waitFor(() => fixture.game.getState().phase === 'RACE' && fixture.game.rules.now >= fixture.game.getState().sessionStartAt, 'départ de course');
  await wait(300); // laisse le moteur entrer dans l'étape de course avant le premier geste
}

/** N1 : appareils choisis sur la table, place déjà prise refusée, départ, téléphone coupé puis repris par son jeton. */
async function n1(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { table, phones, tokens } = await lobby(fixture);
    table.send({ type: 'StartScenario', id: 'N1', mode: 'eval' });
    await onStep(fixture, 'n1-appareils');
    assert.equal(fixture.game.getState().phase, 'SETUP');
    for (const seat of SEATS) table.send({ type: 'SetSeatDevice', seat, device: 'phone' });
    await onStep(fixture, 'n1-refus');
    const stranger = await fixture.client('player');
    stranger.send({ type: 'Join', seat: 'A-pilot' });
    assert.equal((await stranger.receive('JoinRejected')).reason, 'room-full', 'quatre postes pris : la salle est pleine');
    await onStep(fixture, 'n1-depart');
    table.send({ type: 'ConfirmSetup' });
    await onStep(fixture, 'n1-coupure');
    await raceGo(fixture);
    phones['B-pilot'].ws.terminate();
    await waitFor(() => fixture.game.getState().scenario!.teams.B.progress[0] === 1, 'coupure du téléphone rose');
    const back = await fixture.client('player');
    back.send({ type: 'Join', token: tokens['B-pilot'] });
    assert.equal((await back.receive('Joined')).seat, 'B-pilot');
    await waitFor(() => fixture.game.getState().scenario!.finished, 'fin de N1');
    const log = fixture.game.rules.scenario!.log;
    assert.ok(!log.some(entry => entry.kind === 'actor'), 'en évaluation, aucun acteur simulé');
    assert.deepEqual(log.filter(entry => entry.kind === 'complete').map(entry => entry.step), ['n1-appareils', 'n1-refus', 'n1-depart', 'n1-coupure']);
  } finally { await fixture.close(); }
}

/** N2 : le stock du copilote cyan arrive en privé, il l'arme, et le copilote rose le vole avec le geste de la table. */
async function n2(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { table, phones } = await lobby(fixture);
    const state = fixture.game.getState();
    table.send({ type: 'StartScenario', id: 'N2', mode: 'eval' });
    await onStep(fixture, 'n2-stock');
    await raceGo(fixture);
    state.pickups = [{ id: 0, pos: state.cars.A.pos, kind: 'slingshot', respawnAt: 0 }];
    fixture.game.rules.afterMove('A', state.cars.A.pos, fixture.game.rules.now);
    assert.equal(state.cars.A.heldItem, 'slingshot');
    phones['B-copilot'].send({ type: 'ScenarioAnswer', team: 'B', choice: 0 });
    phones['A-copilot'].send({ type: 'ScenarioAnswer', team: 'B', choice: 0 });
    await onStep(fixture, 'n2-arme');
    phones['A-copilot'].send({ type: 'Power' });
    await onStep(fixture, 'n2-vol');
    assert.equal(state.cars.A.itemArmed, true);
    const target = state.cars.B.pos;
    table.send({ type: 'Slingshot', team: 'B', anchor: { x: target.x - 220, y: target.y }, pouch: { x: target.x - 330, y: target.y } });
    await onStep(fixture, 'n2-compris');
    await waitFor(() => !!state.scenario!.notice['A-copilot'], 'message « bonus volé » du copilote cyan');
    assert.match(state.scenario!.notice['A-copilot'] ?? '', /volé/);
    assert.equal(state.scenario!.notice['B-copilot'], undefined);
    phones['A-copilot'].send({ type: 'ScenarioAnswer', team: 'A', choice: 0 });
    await waitFor(() => state.scenario!.finished, 'fin de N2');
  } finally { await fixture.close(); }
}

/** N3 : pose, déplacement et refus d'un mur depuis le téléphone du copilote cyan, puis le mur est touché par l'équipe rose. */
async function n3(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { table, phones } = await lobby(fixture);
    const state = fixture.game.getState();
    fixture.game.rules.setTangiblePlacementMode('touch');
    state.wideTable = true;
    phones['A-copilot'].send({ type: 'SetAccessibility', on: true });
    await phones['A-copilot'].flush();
    table.send({ type: 'StartScenario', id: 'N3', mode: 'eval' });
    await raceGo(fixture);
    await onStep(fixture, 'n3-pose');
    let requestId = 0;
    const place = async (x: number) => {
      const since = phones['A-copilot'].messages.length;
      phones['A-copilot'].send({ type: 'RemotePlacement', requestId: ++requestId, target: { kind: 'tangible', id: 1, pos: { x, y: 530 }, angle: 45 } });
      const result = await phones['A-copilot'].receive('RemotePlacementResult', since);
      return result.ok ? 'ok' : result.reason;
    };
    assert.equal(await place(900), 'ok');
    await onStep(fixture, 'n3-deplace');
    assert.equal(await place(1000), 'ok');
    await onStep(fixture, 'n3-refus');
    assert.equal(await place(-1), 'outside-table');
    await onStep(fixture, 'n3-effet');
    assert.equal(state.walls.length, 1, 'le refus conserve le mur posé');
    fixture.game.rules.host.feedback('wallHit', state.cars.B.pos.x, state.cars.B.pos.y, 'B' as Team);
    await waitFor(() => state.scenario!.finished, 'fin de N3');
  } finally { await fixture.close(); }
}

/** N6 : coupure du pilote rose, reprise avec son jeton, puis place libérée par l'animateur et reprise par un autre téléphone. */
async function n6(): Promise<void> {
  const fixture = await socketFixture();
  try {
    const { table, phones, tokens } = await lobby(fixture);
    table.send({ type: 'StartScenario', id: 'N6', mode: 'eval' });
    await raceGo(fixture);
    await onStep(fixture, 'n6-coupure');
    phones['B-pilot'].ws.terminate();
    await onStep(fixture, 'n6-reprise');
    assert.equal(fixture.game.getState().seats['B-pilot'].connected, false);
    const same = await fixture.client('player');
    same.send({ type: 'Join', token: tokens['B-pilot'] });
    await same.receive('Joined');
    await onStep(fixture, 'n6-autre');
    fixture.game.kickSeat('B-pilot');
    const other = await fixture.client('player');
    other.send({ type: 'Join', seat: 'B-pilot' });
    assert.equal((await other.receive('Joined')).seat, 'B-pilot');
    await waitFor(() => fixture.game.getState().scenario!.finished, 'fin de N6');
  } finally { await fixture.close(); }
}

await n1();
console.log('✓ Scénario N1 en réseau : appareils, place refusée, départ, téléphone coupé puis repris');
await n2();
console.log('✓ Scénario N2 en réseau : stock privé, armement public, bonus volé et message du copilote');
await n3();
console.log('✓ Scénario N3 en réseau : pose, déplacement et refus d\'un mur depuis le téléphone');
await n6();
console.log('✓ Scénario N6 en réseau : coupure, reprise par jeton, reprise par un autre téléphone');
await playCopilotTutorials();
