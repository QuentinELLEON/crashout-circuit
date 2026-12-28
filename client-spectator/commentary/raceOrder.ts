/** Situe les voitures dans leur secteur validé, y compris au croisement d'un circuit en huit. */
import type { RaceCar } from '../../server/protocol/raceView.js';
import type { TrackGeometry } from '../../server/types.js';
import { closestOnSegment } from '../../server/geometry.js';

/** Mesure la progression dans le secteur précédant le prochain point de contrôle. */
export function raceProgress(car: RaceCar, track: TrackGeometry): number | undefined {
  const checkpoints = track.featureIndices.checkpoints;
  const count = checkpoints.length, n = track.centerline.length, next = car.checkpointIndex;
  if (!n || count < 2 || next === undefined || !Number.isInteger(next) || next < 0 || next >= count) return;
  const sector = (next + count - 1) % count;
  const start = checkpoints[sector], end = checkpoints[next];
  if (start === end || !track.centerline[start] || !track.centerline[end]
    || !Number.isInteger(start) || !Number.isInteger(end)) return;

  let distance = 0, nearest = Infinity, at = 0;
  for (let i = start; i !== end; i = (i + 1) % n) {
    const a = track.centerline[i], b = track.centerline[(i + 1) % n];
    const point = closestOnSegment(car.pos, a, b);
    const d = (point.x - car.pos.x) ** 2 + (point.y - car.pos.y) ** 2;
    if (d < nearest) {
      nearest = d;
      at = distance + Math.hypot(point.x - a.x, point.y - a.y);
    }
    distance += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return car.lap * count + sector + at / Math.max(distance, 1);
}
