/**
 * Scénarios du bonus encre : ramassage, déclenchement par POWER sur le pilote adverse, maniabilité réduite et pause.
 * Liens : server/rules/gameplay/ink/inkItem.ts, server/PhysicsLoop.ts, server/rules/session/sessionControl.ts.
 * Importé par scripts/acceptance.ts, lancé depuis les scripts npm de package.json.
 */
import assert from 'node:assert/strict';
import type { Team } from '../../../server/types.js';
import { config } from '../../../server/config.js';
import { wrapAngle } from '../../../server/geometry.js';
import { test, section, raceRig, msg, type Rig } from '../harness.js';

section('Ink');

/** Fait conduire les deux voitures tout droit à pleine vitesse puis mesure combien chacune a tourné en braquant à fond. */
function turnedAngles(r: Rig, seconds: number): Record<Team, number> {
  const start = { A: r.state.cars.A.angle, B: r.state.cars.B.angle };
  for (let i = 0; i < seconds * 60; i++) {
    for (const team of ['A', 'B'] as const) r.rules.onPilotInput(team, msg({ type: 'PilotInput' as const, team, throttle: 1, steer: 1 }));
    r.advance(1000 / 60);
  }
  return { A: wrapAngle(r.state.cars.A.angle - start.A), B: wrapAngle(r.state.cars.B.angle - start.B) };
}

/** Vérifie que l'encre ramassée part sur le pilote adverse à l'appui sur POWER, sans geste ni armement. */
test('ink: POWER splashes the opposing pilot immediately and consumes the stock', () => {
  const r = raceRig();
  r.state.cars.A.heldItem = 'ink';
  r.rules.onPower('A');
  assert.equal(r.state.cars.A.heldItem, null);
  assert.equal(r.state.cars.A.itemArmed, false, 'no armed gesture for ink');
  assert.equal(r.state.cars.A.inkUntil, 0, 'the thrower keeps a clear view');
  assert.equal(r.state.cars.B.inkUntil, r.clock.now + config.inkS * 1000);
  assert.ok(r.feedback.includes('inkSplat') && r.feedback.includes('itemUsed'));
});

/** Vérifie que l'encre n'attend pas la réservation de la table et que POWER sans encre ne touche personne. */
test('ink: not blocked by an opposing armed bonus, and a plain POWER does nothing', () => {
  const r = raceRig();
  r.state.cars.B.heldItem = 'slingshot';
  r.rules.onPower('B');
  r.state.cars.A.heldItem = 'ink';
  r.rules.onPower('A');
  assert.equal(r.state.cars.A.heldItem, null);
  assert.ok(r.state.cars.B.inkUntil > r.clock.now);
  assert.equal(r.state.cars.B.itemArmed, true, 'the other armed bonus stays reserved');
  const idle = raceRig();
  idle.rules.onPower('A');
  assert.equal(idle.state.cars.B.inkUntil, 0);
});

/** Vérifie que seule la voiture éclaboussée tourne moins vite, puis retrouve sa maniabilité à la fin de l'effet. */
test('ink: reduces handling of the inked car only, for the duration of the effect', () => {
  const inked = raceRig();
  inked.state.cars.B.inkUntil = inked.clock.now + config.inkS * 1000;
  const during = turnedAngles(inked, 0.4);
  assert.ok(during.A > 0.05, 'the control car turns');
  assert.ok(Math.abs(during.B / during.A - config.inkTurnFactor) < 0.08, `inked car keeps ~${config.inkTurnFactor} of its turning (got ${during.B / during.A})`);
  const expired = raceRig();
  expired.state.cars.B.inkUntil = expired.clock.now - 1;
  const after = turnedAngles(expired, 0.4);
  assert.ok(Math.abs(after.B / after.A - 1) < 0.08, 'handling is back to normal once the ink expires');
});

/** Vérifie que la tache ne s'use pas pendant une pause : l'échéance est décalée à la reprise. */
test('ink: the splash does not run down while paused', () => {
  const r = raceRig();
  r.state.cars.B.inkUntil = r.clock.now + 4000;
  r.rules.togglePause();
  r.clock.now += 10_000;
  r.rules.togglePause();
  assert.equal(r.state.cars.B.inkUntil, r.clock.now + 4000);
});

/** Vérifie que l'essai solo éclabousse le pilote seul, par intervalles, et seulement avec les outils de développement. */
test('ink: the solo drill inks the lone pilot at intervals, only with developer tools', () => {
  const normal = raceRig();
  normal.state.soloTest = true;
  normal.advance(8000);
  assert.equal(normal.state.cars.A.inkUntil, 0, 'no drill without developer tools');
  const r = raceRig();
  r.state.soloTest = true;
  r.state.developerTools = true;
  r.advance(4000);
  assert.equal(r.state.cars.A.inkUntil, 0, 'a pause before the first splash');
  r.advance(2000);
  const first = r.state.cars.A.inkUntil;
  assert.ok(first > r.clock.now, 'first splash is active');
  r.advance(config.inkS * 1000 + 6000);
  assert.ok(r.state.cars.A.inkUntil > first, 'a new splash follows the pause');
  assert.equal(r.state.cars.B.inkUntil, 0);
});
