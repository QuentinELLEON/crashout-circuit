/** Transmet le contact qui cible une voiture et la progression visible du drift. */
import type { Vec2 } from './gameState.js';
import type { BaseMsg } from './messages.js';

export const DRIFT_GRIP_RADIUS = 42;
export const DRIFT_MIN_SPEED = 82;
export const DRIFT_SWIPE_DISTANCE = 42;

export type DriftState = { side: -1 | 1; progress: number; expiresAt: number };

export type PilotDriftMsg = BaseMsg & { type: 'PilotDrift'; gesture: number } & (
  { action: 'start'; at: Vec2 } | { action: 'aim'; at: Vec2 } | { action: 'end' }
);

/** Déduit le sens d’un glissé vers le côté ou vers l’avant de la voiture. */
export function driftSwipeSide(from: Vec2, at: Vec2, angle: number): -1 | 1 | null {
  const dx = at.x - from.x, dy = at.y - from.y, distance = Math.hypot(dx, dy);
  if (distance < DRIFT_SWIPE_DISTANCE || distance > 310) return null;
  const c = Math.cos(angle), s = Math.sin(angle);
  const side = (dy * c - dx * s) / distance;
  if (Math.abs(side) < .35 || (dx * c + dy * s) / distance < -.25) return null;
  return side > 0 ? 1 : -1;
}
