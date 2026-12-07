/**
 * Repères sur le circuit devant une voiture : échantillons du ruban, position anticipée d'une voiture et pose d'une zone d'accélération.
 * Liens : server/modes/cpu/cpuAvoidance.ts, server/modes/cpu/cpuCopilot.ts, server/geometry.ts.
 * Géométrie pure : ne lit ni ne modifie l'état de la partie.
 */
import type { TrackGeometry, Vec2 } from '../../types.js';
import { config } from '../../config.js';
import { dist, nearestOnTrack } from '../../geometry.js';

/** Un point du circuit avec sa normale (côté gauche de la marche, comme le décalage de voie du pilote automatique) et sa demi-largeur. */
export interface TrackSample { index: number; at: Vec2; normal: Vec2; half: number; travelled: number }

/** Parcourt le circuit depuis un indice sur `maxPx` pixels et renvoie un échantillon par point de la ligne centrale. */
export function samplesAhead(track: TrackGeometry, from: number, maxPx: number): TrackSample[] {
  const c = track.centerline, n = c.length, out: TrackSample[] = [];
  let i = ((from % n) + n) % n, travelled = 0;
  for (let guard = 0; travelled <= maxPx && guard < n; guard++) {
    const a = c[(i - 1 + n) % n], b = c[(i + 1) % n], len = dist(a, b) || 1;
    out.push({ index: i, at: c[i], normal: { x: -(b.y - a.y) / len, y: (b.x - a.x) / len }, half: track.widths[i] / 2, travelled });
    const next = (i + 1) % n;
    travelled += dist(c[i], c[next]);
    i = next;
  }
  return out;
}

/** Position d'une voiture après avoir avancé de `px` le long du circuit en gardant son décalage latéral. */
export function advanceAlongTrack(track: TrackGeometry, pos: Vec2, px: number): Vec2 {
  if (px <= 0) return pos;
  const hit = nearestOnTrack(pos, track), samples = samplesAhead(track, hit.index, px);
  const first = samples[0], last = samples.filter(sample => sample.travelled <= px).at(-1) ?? first;
  const lateral = (pos.x - first.at.x) * first.normal.x + (pos.y - first.at.y) * first.normal.y;
  return { x: last.at.x + last.normal.x * lateral, y: last.at.y + last.normal.y * lateral };
}

/** Extrémités d'une zone d'accélération posée en travers du circuit à `ahead` px devant l'indice donné, dans les bornes de longueur du bonus. */
export function boostGateEnds(track: TrackGeometry, from: number, ahead: number): [Vec2, Vec2] | null {
  const spot = samplesAhead(track, from, ahead).at(-1);
  if (!spot) return null;
  const reach = Math.max(config.boostLenMinPx + 4, Math.min(config.boostLenMaxPx - 4, spot.half * 1.7)) / 2;
  return [
    { x: spot.at.x + spot.normal.x * reach, y: spot.at.y + spot.normal.y * reach },
    { x: spot.at.x - spot.normal.x * reach, y: spot.at.y - spot.normal.y * reach },
  ];
}
