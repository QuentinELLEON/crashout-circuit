/**
 * Convertit le tracé et les commandes de précision en positions logiques sur la carte.
 * Liens : AccessiblePlacement.ts, server/rules/gameplay/remotePlacementGeometry.ts.
 */
import type { GameState, RemotePlacementTarget, TrackGeometry, Vec2 } from '../../../server/types.js';
import type { TangibleId } from '../../../server/tangibles/tangibles.js';
import { dist, nearestOnTrack, trackTangent } from '../../../server/geometry.js';

/** Renvoie l'angle de la direction indiquée sur la carte. */
export function bearing(from: Vec2, to: Vec2): number {
  return Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
}

/** Ramène un angle dans un tour complet. */
export function wrapDegrees(angle: number): number { return ((angle % 360) + 360) % 360; }

/** Identifie les objets qui se posent avec un tracé à un doigt. */
export function usesTrace(target: RemotePlacementTarget): boolean {
  return target.kind === 'boost' || (target.kind === 'tangible' && target.id === 1);
}

/** Cherche l'objet visible le plus proche dans une zone de contact adaptée au zoom. */
export function touchedTangible(state: GameState, point: Vec2, worldPerPixel: number): TangibleId | undefined {
  const { logicalWidth, logicalHeight, wallWidthPx } = state.params;
  const minRadius = 18 * worldPerPixel;
  let touched: TangibleId | undefined, nearest = Infinity;
  const wall = state.walls.find(item => item.id === 'wall-1');
  if (state.tangibles[1]?.status === 'placed' && wall) {
    const radians = wall.angle * Math.PI / 180;
    const dx = point.x - wall.pos.x, dy = point.y - wall.pos.y;
    const x = Math.abs(dx * Math.cos(radians) + dy * Math.sin(radians));
    const y = Math.abs(-dx * Math.sin(radians) + dy * Math.cos(radians));
    const halfWidth = (wall.widthPx ?? wallWidthPx) / 2;
    const distance = Math.hypot(Math.max(0, x - wall.lengthPx / 2), Math.max(0, y - halfWidth));
    if (distance <= Math.max(0, minRadius - halfWidth)) { touched = 1; nearest = distance; }
  }
  for (const id of [2, 3] as const) {
    const pylon = state.tangibles[id];
    if (pylon?.status !== 'placed') continue;
    const distance = Math.hypot(point.x - pylon.x * logicalWidth, point.y - pylon.y * logicalHeight);
    if (distance <= Math.max(minRadius, 15) && (distance < nearest || touched === 1 && distance <= 15)) {
      nearest = distance;
      touched = id;
    }
  }
  return touched;
}

/** Conserve le centre et la direction du tracé. Le mur gardera sa longueur réglementaire. */
export function tracedPlacement(start: Vec2, end: Vec2) {
  return {
    pos: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
    angle: bearing(start, end),
    length: dist(start, end),
  };
}

/** Donne le point du circuit à un pourcentage du tour depuis la ligne de départ. */
export function pointAlong(track: TrackGeometry, percent: number, offset: number): Vec2 | null {
  const path = orderedPath(track);
  if (path.length < 2) return null;
  const total = path.reduce((sum, entry) => sum + entry.length, 0);
  let remaining = total * percent / 100;
  for (const { a, b, length } of path) {
    if (remaining <= length && length > 0) {
      const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length;
      return { x: a.x + dx * remaining + dy * offset, y: a.y + dy * remaining - dx * offset };
    }
    remaining -= length;
  }
  return path[0].a;
}

/** Décrit la position projetée sur le tour pour donner un repère sans lire la carte. */
export function trackPercent(track: TrackGeometry, pos: Vec2): number {
  const path = orderedPath(track);
  if (!path.length) return 0;
  const hit = nearestOnTrack(pos, track);
  const at = path.findIndex(entry => entry.index === hit.index);
  const reached = path.slice(0, at).reduce((sum, entry) => sum + entry.length, 0);
  const total = path.reduce((sum, entry) => sum + entry.length, 0);
  return total ? Math.round(100 * (reached + dist(path[at].a, hit.closest)) / total) % 100 : 0;
}

/** Oriente par défaut le boost vers le travers de la chaussée. */
export function transverseAngle(track: TrackGeometry, pos: Vec2): number {
  const tangent = trackTangent(track, nearestOnTrack(pos, track).index);
  return bearing({ x: 0, y: 0 }, { x: -tangent.y, y: tangent.x });
}

/** Indexe la boucle depuis la ligne de départ et mesure ses segments. */
function orderedPath(track: TrackGeometry) {
  const points = track.centerline, count = points.length;
  return points.map((_, step) => {
    const index = (track.featureIndices.start + step) % count;
    const a = points[index], b = points[(index + 1) % count];
    return { index, a, b, length: dist(a, b) };
  });
}
