/** Transmet le contact qui cible une voiture et la progression visible du drift. */
import type { GameState, Vec2 } from './gameState.js';
import type { BaseMsg } from './messages.js';

export const DRIFT_GRIP_RADIUS = 42;
export const DRIFT_MIN_SPEED = 82;
export const DRIFT_SWIPE_DISTANCE = 42;
export const DRIFT_SCENARIO = 'D1';
export const DRIFT_CAR_STEP = 'd1-relance';
export const DRIFT_PILOT = 'A-pilot';

/** Identifie l'exercice et sa phase de manipulation sur les deux appareils. */
export function driftScenario(state: Pick<GameState, 'scenario'>): boolean {
  return state.scenario?.id === DRIFT_SCENARIO;
}

export function driftPractice(state: Pick<GameState, 'scenario'>): boolean {
  const task = state.scenario;
  return task?.id === DRIFT_SCENARIO && !task.finished && !task.validated && task.steps[task.step] === DRIFT_CAR_STEP;
}

export function driftGripRadius(state: Pick<GameState, 'scenario'>): number {
  return driftPractice(state) ? 56 : DRIFT_GRIP_RADIUS;
}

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
