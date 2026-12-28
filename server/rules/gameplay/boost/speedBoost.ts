/** Applique la relance de course et conserve le plus fort des boosts simultanés. */
import { config } from '../../../config.js';
import type { Car } from '../../../types.js';

/** Donne l'impulsion uniquement pour la part de vitesse nouvellement gagnée. */
export function applyRaceBoost(car: Car, now: number, strength: number, duration: number,
  source: NonNullable<Car['boostFrom']>): void {
  const held = car.boostUntil > now ? car.boostK : 0;
  if (strength >= held) car.boostFrom = source;
  if (strength > held) car.speed = Math.max(0, car.speed) * (1 + config.boostGain * strength) / (1 + config.boostGain * held);
  car.boostK = Math.max(held, strength);
  car.boostUntil = Math.max(car.boostUntil, now + duration);
}
