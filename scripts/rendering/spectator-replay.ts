/** Vérifie la lecture historique et la priorité des nouveaux incidents. */
import assert from 'node:assert/strict';
import { IncidentDirector } from '../../client-spectator/camera/IncidentDirector.js';
import { ShotTransition, type Shot } from '../../client-spectator/camera/ShotTransition.js';
import { createInitialState } from '../../server/rules/GameRules.js';
import { generatePreset } from '../../server/track/MapGenerator.js';
import type { RaceIncident } from '../../server/protocol/raceView.js';

const director = new IncidentDirector();
const game = createInitialState();
game.track = generatePreset();
game.phase = 'RACE';
const reference = game.track.centerline[0];
const wall: RaceIncident = { t: 2000, team: 'A', kind: 'wall', x: reference.x, y: reference.y };
const fall: RaceIncident = { ...wall, t: 3550, team: 'B', kind: 'fall' };

function record(t: number): void {
  const state = { ...game, cars: {
    A: { ...game.cars.A, pos: { x: reference.x + t / 50, y: reference.y } },
    B: { ...game.cars.B, pos: { x: reference.x, y: reference.y + t / 50 } },
  } };
  director.record(state, t);
}

for (let t = 0; t < wall.t; t += 50) record(t);
director.incident(wall, game);
assert.equal(director.view(game, game.cars, wall.t, wall.t)?.angle, 0);
for (let t = wall.t + 50; t < fall.t; t += 50) {
  record(t);
  director.view(game, game.cars, t, t);
}
const interrupted = director.view(game, game.cars, fall.t, fall.t)!;
assert.equal(interrupted.angle, 1);
assert.ok(interrupted.now < wall.t);
assert.notDeepEqual(interrupted.poses.A.pos, game.cars.A.pos);
assert.equal(director.view(game, game.cars, fall.t + 50, fall.t + 50, true)?.now, interrupted.now);

director.incident(fall, game);
const latest = director.view(game, game.cars, fall.t, fall.t)!;
assert.equal(latest.incident, fall);
assert.equal(latest.angle, 0);
assert.deepEqual(latest.shot.target, [game.cars.B.pos.x, 7, game.cars.B.pos.y]);

const stages: string[] = [];
let resumed = false;
for (let t = fall.t + 50; t < 24000; t += 50) {
  record(t);
  const frame = director.view(game, game.cars, t, t);
  if (!frame) break;
  const stage = frame.incident.kind + ':' + frame.angle;
  if (stages.at(-1) !== stage) stages.push(stage);
  if (frame.incident === wall && !resumed) {
    assert.equal(frame.now, interrupted.now);
    resumed = true;
  }
}
assert.deepEqual(stages, ['fall:0', 'fall:1', 'fall:2', 'wall:1', 'wall:2']);
assert.equal(director.view(game, game.cars, 24000, 24000), null);

game.phase = 'READY';
director.record(game, 24100);
assert.equal(director.view(game, game.cars, 24100, 24100), null);

const transition = new ShotTransition();
const live: Shot = { key: 'direct', source: 'live' };
const replay: Shot = { key: 'incident:1', source: 'replay' };
const secondAngle: Shot = { ...replay, key: 'incident:2' };
const booth: Shot = { key: 'RESULT', source: 'booth' };
const finish: Shot = { key: 'finish', source: 'finish' };
const clear = { hold: false, opacity: 0, stinger: '' };
assert.deepEqual(transition.frame(live, 0, false), clear);
assert.deepEqual(transition.frame(replay, 100, false), { hold: true, opacity: 0, stinger: 'Ralenti' });
assert.equal(transition.frame(replay, 379, false).hold, true);
assert.deepEqual(transition.frame(replay, 380, false), { hold: false, opacity: 1, stinger: 'Ralenti' });
assert.deepEqual(transition.frame(replay, 660, false), clear);
assert.equal(transition.frame(secondAngle, 800, false).hold, true);
assert.deepEqual(transition.frame(secondAngle, 940, false), { hold: false, opacity: .45, stinger: '' });
assert.deepEqual(transition.frame(secondAngle, 1080, false), clear);
assert.equal(transition.frame(live, 1100, false).hold, true);
assert.deepEqual(transition.frame(finish, 1380, false), { hold: false, opacity: 1, stinger: 'Arrivée' });
assert.deepEqual(transition.frame(finish, 1660, false), clear);
assert.equal(transition.frame(booth, 1700, false).hold, true);
assert.deepEqual(transition.frame(booth, 1980, false), { hold: false, opacity: 1, stinger: 'En cabine' });
assert.deepEqual(transition.frame(live, 1990, true), clear, 'un départ ou le mouvement réduit coupe immédiatement');

console.log('Réalisation spectateur : direct, deux angles historiques et reprise après interruption.');
