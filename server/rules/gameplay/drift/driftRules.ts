/** Valide le poste pilote et combine le geste de table avec une commande de direction fraîche. */
import type { Car } from '../../../types.js';
import type { GameRules } from '../../GameRules.js';
import { applyRaceBoost } from '../boost/speedBoost.js';
import { config } from '../../../config.js';
import { driftAvailable } from './driftAvailability.js';

/** Charge progressivement le drift si le téléphone tourne dans le sens du geste. */
export function steerDrift(rules: GameRules, car: Car, steer: number, now: number, dt: number): number {
  const drift = car.drift;
  if (!drift) return 0;
  if (drift.expiresAt <= now || !driftAvailable(rules.state, car.team, now)) {
    delete car.drift;
    return 0;
  }
  if (now - rules.lastPilotInputAt[car.team] > config.pilotInputTimeoutMs || steer * drift.side < .12) {
    drift.progress = Math.max(0, drift.progress - dt * 2);
    return 0;
  }
  drift.progress = Math.min(1, drift.progress + dt / .26);
  return drift.side * Math.min(1, .25 + drift.progress);
}

/** Accorde la relance si la voiture a terminé sa glisse sur la chaussée et sans choc. */
export function finishDrift(rules: GameRules, car: Car, now: number, hpBefore: number): void {
  if (!car.drift) return;
  const safe = driftAvailable(rules.state, car.team, now) && car.hp === hpBefore;
  if (safe && car.drift.progress < 1) return;
  delete car.drift;
  delete car.driftGripUntil;
  if (!safe) return;
  car.driftReadyAt = now + 2500;
  applyRaceBoost(car, now, .46, 1050, 'drift');
  rules.host.feedback('driftBoost', car.pos.x, car.pos.y, car.team);
  rules.scenarioEvent({ kind: 'driftBoost', team: car.team });
}
