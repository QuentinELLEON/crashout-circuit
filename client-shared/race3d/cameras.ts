/** Calcule le cadrage des caméras de course à partir des poses serveur. */
import type { TrackGeometry, Vec2 } from '../../server/types.js';
import { nearestOnTrack, trackTangent } from '../../server/geometry.js';
import { shorterAngle } from '../raceMap/raceFrames.js';

export type CameraMode = 'cockpit' | 'chase' | 'overview';
export const COCKPIT_FOG = { near: 155, far: 395, clip: 415 } as const;
type Position = [x: number, height: number, z: number];
export type CameraShot = { eye: Position; target: Position; fov: number; far: number; top: boolean };

export function shotFor(mode: CameraMode, pos: Vec2, angle: number, bounds: { center: Vec2; span: number }): CameraShot {
  const x = Math.cos(angle), z = Math.sin(angle);
  const at = (forward: number, height: number): Position => [pos.x + x * forward, height, pos.y + z * forward];
  switch (mode) {
    case 'cockpit': return { eye: at(4, 19), target: at(100, 16), fov: 49, far: COCKPIT_FOG.clip, top: false };
    case 'chase': return { eye: at(-90, 60), target: at(46, 22), fov: 48, far: 1700, top: false };
    case 'overview': {
      const { center, span } = bounds;
      return { eye: [center.x, span * 1.22, center.y], target: [center.x, 0, center.y], fov: 54,
        far: span * 3 + 100, top: true };
    }
  }
}

/** Suit le cap sans sauter lorsque la voiture franchit la coupure de ±π. */
export function followHeading(current: number, target: number, smoothing: number): number {
  return current + shorterAngle(current, target) * smoothing;
}

/** Anticipe la branche devant la voiture en limitant le décalage entre le kart et la caméra. */
export function chaseHeading(track: TrackGeometry, pos: Vec2, heading: number): number {
  const ahead = { x: pos.x + Math.cos(heading) * 55, y: pos.y + Math.sin(heading) * 55 };
  const near = nearestOnTrack(ahead, track);
  if (near.distance > 90) return heading;
  const axis = trackTangent(track, near.index);
  let turn = shorterAngle(heading, Math.atan2(axis.y, axis.x));
  if (Math.cos(turn) < 0) turn -= Math.sign(turn) * Math.PI;
  const limit = Math.PI / 18;
  return heading + Math.max(-limit, Math.min(limit, turn * .35));
}
