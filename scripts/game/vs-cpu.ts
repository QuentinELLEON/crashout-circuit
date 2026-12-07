/**
 * Vérifie le mode VS CPU au niveau des règles : préparation, conduite et évitement de l'IA, emploi des bonus, réparation, victoire et retour à l'accueil.
 * Liens : server/modes/cpu/vsCpuFlow.ts, server/modes/cpu/, server/PhysicsLoop.ts.
 * Lancé depuis les scripts npm de package.json (test:vs-cpu).
 */
import assert from 'node:assert/strict';
import { createInitialState, GameRules } from '../../server/rules/GameRules.js';
import type { RulesHost } from '../../server/rules/GameRules.js';
import { PhysicsLoop } from '../../server/PhysicsLoop.js';
import { AutomaticPilot } from '../../server/modes/AutomaticPilot.js';
import { handleTableGameplay } from '../../server/net/tableCommands.js';
import { config } from '../../server/config.js';
import { dist, nearestOnTrack } from '../../server/geometry.js';
import { samplesAhead } from '../../server/modes/cpu/trackAhead.js';
import type { Difficulty, Team } from '../../server/types.js';

let passed = 0;
/** Exécute le scénario et l'ajoute au bilan. */
function test(name: string, run: () => void): void { run(); passed++; console.log(`  ✓ ${name}`); }

/** Prépare une partie VS CPU prête à rouler (IA équipe B) avec une horloge et un humain simulés. */
function rig(difficulty: Difficulty = 'hard', seed = 7) {
  const state = createInitialState(), clock = { now: 1_000_000 };
  state.params.difficulty = difficulty;
  const feedback: Array<{ kind: string; team: Team }> = [];
  const host: RulesHost = {
    transition: phase => { state.phase = phase; },
    broadcastFull() {},
    feedback: (kind, _x, _y, team) => feedback.push({ kind, team }),
  };
  let s = seed;
  const rng = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const rules = new GameRules(state, host, () => clock.now, rng);
  const physics = new PhysicsLoop(state, rules, () => {}, () => clock.now);
  const human = new AutomaticPilot();
  /** Fait avancer la simulation ; l'humain simulé roule comme un pilote correct sur la table. */
  const advance = (ms: number, humanDrives = true) => {
    for (let t = 0; t < ms; t += 1000 / 60) {
      clock.now += 1000 / 60;
      if (humanDrives && state.phase === 'RACE' && state.track && clock.now >= state.sessionStartAt) {
        const c = human.command(state.cars.A, state.track, state.trackVersion);
        rules.onPilotInput('A', { type: 'PilotInput', t: 0, team: 'A', throttle: c.throttle, steer: c.steer });
      }
      physics.step(clock.now, 1 / 60);
    }
  };
  /** Lance la partie comme l'accueil puis la préparation, et laisse passer les feux. */
  const start = () => {
    assert.equal(rules.startVsCpu(), true);
    rules.confirmSetup();
    advance(3100, false);
  };
  return { state, rules, clock, feedback, advance, start };
}

/** Prépare l'équipe humaine : sa voiture reste hors jeu pour isoler l'IA. */
const parkHuman = (r: ReturnType<typeof rig>) => { r.state.cars.A.disabled = true; };

test('VS CPU opens the setup with the AI seats taken, then starts the preset race', () => {
  const r = rig();
  assert.equal(r.rules.startVsCpu(), true);
  assert.equal(r.state.phase, 'SETUP');
  assert.deepEqual(r.state.vsCpu, { team: 'B' });
  for (const seat of ['B-pilot', 'B-copilot'] as const) assert.deepEqual(r.state.seats[seat], { taken: true, connected: true, name: 'IA' });
  r.rules.setSeatDevice({ type: 'SetSeatDevice', t: 0, seat: 'B-pilot', device: 'phone' });
  assert.equal(r.state.seatDevices['B-pilot'], 'table', 'the AI seat keeps its device');
  r.rules.confirmSetup();
  assert.equal(r.state.phase, 'RACE');
  assert.equal(r.state.track?.preset, true);
  assert.ok(r.state.pickups.length > 0, 'pickups are in play');
});

test('VS CPU is refused when no team has both seats free, and outside the lobby', () => {
  const r = rig();
  r.state.seats['A-pilot'] = { taken: true, connected: true };
  r.state.seats['B-copilot'] = { taken: true, connected: true };
  assert.equal(r.rules.startVsCpu(), false);
  assert.equal(r.state.phase, 'LOBBY');
  assert.equal(r.state.vsCpu, null);
  const taken = rig();
  taken.state.seats['B-pilot'] = { taken: true, connected: true };
  assert.equal(taken.rules.startVsCpu(), true);
  assert.deepEqual(taken.state.vsCpu, { team: 'A' }, 'a human on B leaves A to the AI');
  const busy = rig();
  busy.state.soloTest = true;
  assert.equal(busy.rules.startVsCpu(), false);
});

test('the AI pilot drives laps on the track on every difficulty without help', () => {
  for (const level of ['easy', 'medium', 'hard'] as const) {
    const r = rig(level);
    r.start(); parkHuman(r);
    let worst = 0;
    for (let i = 0; i < 90; i++) {
      r.advance(1000, false);
      const car = r.state.cars.B;
      worst = Math.max(worst, nearestOnTrack(car.pos, r.state.track!).distance);
    }
    assert.ok(r.state.cars.B.lap >= 1, `${level}: at least one lap in 90 s (lap ${r.state.cars.B.lap})`);
    assert.equal(r.state.cars.B.disabled, false, `${level}: never fell`);
    assert.ok(worst < 80, `${level}: stays on the ribbon (${worst.toFixed(0)} px)`);
  }
});

test('the AI never moves without the rules: table messages for its team are ignored', () => {
  const r = rig();
  r.start();
  const before = { ...r.rules.inputs.B };
  handleTableGameplay(r.rules, { type: 'PilotInput', t: 0, team: 'B', throttle: 0, steer: -1 });
  handleTableGameplay(r.rules, { type: 'ToggleDriveMode', t: 0, team: 'B' });
  handleTableGameplay(r.rules, { type: 'BorderPull', t: 0, team: 'B', x: 0, y: 0, dx: 1, dy: 1 });
  assert.deepEqual(r.rules.inputs.B, before);
  assert.equal(r.state.driveMode.B, 'auto');
  assert.equal(r.state.cooldowns.B.borderPull, 0);
});

/** Durée (ms de simulation) avant qu'une condition soit vraie, ou -1 si elle ne l'est pas dans `limit`. */
function waitFor(r: ReturnType<typeof rig>, done: () => boolean, limit: number, humanDrives = false): number {
  for (let t = 0; t < limit; t += 50) {
    if (done()) return t;
    r.advance(50, humanDrives);
  }
  return done() ? limit : -1;
}

test('the AI pilot steers around an opposing wall instead of hitting it', () => {
  const r = rig('hard');
  r.start(); parkHuman(r);
  const track = r.state.track!, car = r.state.cars.B;
  const spot = samplesAhead(track, nearestOnTrack(car.pos, track).index, 330).at(-1)!;
  const heading = Math.atan2(spot.normal.x, -spot.normal.y) * 180 / Math.PI;
  r.state.walls.push({ id: 'w1', team: 'A', pos: spot.at, angle: heading, lengthPx: 126, widthPx: 20, disabledUntil: 0 });
  let widest = 0;
  for (let i = 0; i < 12 * 60; i++) {
    r.advance(1000 / 60, false);
    if (dist(car.pos, spot.at) < 70) widest = Math.max(widest, nearestOnTrack(car.pos, track).distance);
  }
  assert.equal(car.hp, 100, 'no wall damage');
  assert.ok(!r.feedback.some(f => f.kind === 'wallHit'), 'no wall hit reported');
  assert.ok(widest >= 26, `the car left its lane to pass the wall (${widest.toFixed(0)} px off centre)`);
  assert.ok(car.lap > 0 || car.checkpointIndex > 1, 'and kept racing');
});

test('the AI copilot plays a boost gate, a stone and ink through the human rules, after a reaction delay', () => {
  const r = rig('hard');
  r.start();
  r.state.cars.B.heldItem = 'boost';
  const boostAfter = waitFor(r, () => r.state.boostGates.length > 0, 5000, true);
  assert.ok(boostAfter >= 350, `not instant (${boostAfter} ms)`);
  assert.ok(boostAfter > 0 && boostAfter < 2500, `boost placed (${boostAfter} ms)`);
  assert.equal(r.state.boostGates[0].team, 'B');
  assert.equal(r.state.cars.B.heldItem, null, 'the stock is consumed by the rules');
  const len = dist(r.state.boostGates[0].a, r.state.boostGates[0].b);
  assert.ok(len >= config.boostLenMinPx && len <= config.boostLenMaxPx, 'gate length within the human limits');
  assert.ok(waitFor(r, () => r.state.cars.B.boostUntil > r.clock.now, 8000, true) >= 0, 'the car crosses its gate and is boosted');

  r.state.cars.B.heldItem = 'slingshot';
  const stoneAfter = waitFor(r, () => r.state.stones.length > 0, 6000, true);
  assert.ok(stoneAfter > 0, `stone thrown (${stoneAfter} ms)`);
  assert.equal(r.state.stones[0].team, 'B');
  assert.equal(r.state.cars.B.heldItem, null);
  const hpBefore = r.state.cars.A.hp;
  r.advance(config.stoneTelegraphS * 1000 + 200, true);
  assert.ok(r.state.cars.A.hp < hpBefore, 'a hard AI lands the stone on the moving opponent');

  r.state.cars.B.heldItem = 'ink';
  assert.ok(waitFor(r, () => r.state.cars.A.inkUntil > r.clock.now, 4000, true) > 0, 'ink splashes the opposing pilot');
  assert.equal(r.state.cars.B.heldItem, null);
});

test('easier levels react later than harder ones', () => {
  const delays = (['hard', 'medium', 'easy'] as const).map(level => {
    const r = rig(level);
    r.start();
    r.state.cars.B.heldItem = 'ink';
    return waitFor(r, () => r.state.cars.A.inkUntil > r.clock.now, 8000, true);
  });
  assert.ok(delays.every(d => d > 0), `all levels act (${delays.join(', ')} ms)`);
  assert.ok(delays[0] < delays[2], `hard (${delays[0]} ms) acts before easy (${delays[2]} ms)`);
});

test('the AI respects the shared gesture: it waits while the humans hold the armed bonus', () => {
  const r = rig('hard');
  r.start();
  r.state.cars.A.heldItem = 'slingshot'; r.state.cars.A.itemArmed = true;
  r.state.cars.B.heldItem = 'boost';
  r.advance(4000, false);
  assert.equal(r.state.boostGates.length, 0, 'no gate while the humans hold the gesture');
  assert.equal(r.state.cars.B.heldItem, 'boost');
  r.state.cars.A.itemArmed = false; r.state.cars.A.heldItem = null;
  assert.ok(waitFor(r, () => r.state.boostGates.length > 0, 4000) >= 0, 'plays as soon as the gesture is free');
});

test('a fallen AI car is repaired by its two stations and returns to the race', () => {
  const r = rig('hard');
  r.start(); parkHuman(r);
  const car = r.state.cars.B;
  car.disabled = true; car.hp = 0;
  r.advance(1500, false);
  assert.ok(r.state.repairPads['B-pilot'].held && r.state.repairPads['B-copilot'].held, 'both keys held');
  r.rules.togglePause();
  assert.equal(r.state.repairPads['B-pilot'].held, false, 'a pause releases the keys');
  r.rules.togglePause();
  assert.ok(waitFor(r, () => !car.disabled, 8000) >= 0, 'repaired');
  assert.ok(car.hp >= config.repairHpRestore);
  assert.ok(r.feedback.some(f => f.kind === 'repairDone' && f.team === 'B'));
  r.advance(500, false);
  assert.equal(r.state.repairPads['B-pilot'].held, false, 'keys released once back on track');
  assert.ok(waitFor(r, () => car.speed > 50, 8000) >= 0, 'drives again');
});

test('the humans can win or lose against the AI', () => {
  const lose = rig('hard');
  lose.start(); parkHuman(lose);
  assert.ok(waitFor(lose, () => lose.state.phase === 'RESULT', 200_000) >= 0, 'race ends');
  assert.equal(lose.state.winner, 'B', 'the AI wins an empty race');
  const win = rig('easy');
  win.start();
  assert.ok(waitFor(win, () => win.state.phase === 'RESULT', 400_000, true) >= 0, 'race ends');
  assert.equal(win.state.winner, 'A', 'a competent human beats the easy AI');
});

test('going back to the lobby frees the AI seats and leaves normal games untouched', () => {
  const r = rig();
  r.start();
  r.rules.resetToLobby();
  assert.equal(r.state.vsCpu, null);
  assert.equal(r.rules.cpu, null);
  for (const seat of ['B-pilot', 'B-copilot'] as const) assert.deepEqual(r.state.seats[seat], { taken: false, connected: false });
  r.rules.enterSetup();
  r.rules.confirmSetup();
  assert.equal(r.state.phase, 'MAP', 'a normal two-team game goes through track creation');
  r.advance(200, false);
  assert.deepEqual(r.rules.inputs.B, { throttle: 1, steer: 0 }, 'the former AI team is not driven any more');
});

console.log(`VS CPU: ${passed} checks passed`);
