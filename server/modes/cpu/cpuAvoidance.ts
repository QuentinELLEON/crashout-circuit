/**
 * Évitement des obstacles du pilote IA : choisit la voie (décalage latéral) qui évite les murs, arcs, piliers et pierres annoncées de l'adversaire.
 * Liens : server/modes/cpu/cpuPilot.ts, server/rules/gameplay/effectsExpiry.ts (mêmes zones de contact que les règles).
 * Les obstacles sont lus dans l'état public de la partie : l'IA ne voit rien que les humains ne voient pas.
 */
import type { GameState, Team, Vec2 } from '../../types.js';
import { config } from '../../config.js';
import { distToSegment } from '../../geometry.js';
import { wallEndpoints } from '../../tangibles/tangibleGeometry.js';
import { CAR_RADIUS, WALL_HALF_THICKNESS } from '../../rules/session/rulesBasics.js';
import type { TrackSample } from './trackAhead.js';

/** Zone à éviter : un segment (ou un point si `a` égale `b`) et la distance minimale du centre de la voiture. */
export interface Hazard { a: Vec2; b: Vec2; radius: number }

/** Marge de sécurité ajoutée à chaque zone de contact. */
const MARGIN_PX = 8;
/** Écart au bord de la piste que l'IA garde par prudence. */
const EDGE_PX = 6;
/** Décalages essayés, en part de la demi-largeur utilisable. */
const FRACTIONS = [-1, -.7, -.35, 0, .35, .7, 1];

/** Liste ce qui peut blesser la voiture de l'équipe : tout sauf ses propres murs et arcs. */
export function hazardsFor(state: GameState, team: Team, now: number): Hazard[] {
  const out: Hazard[] = [];
  for (const wall of state.walls) {
    if (wall.team === team || wall.disabledUntil > now) continue;
    const [a, b] = wallEndpoints(wall.pos, wall.angle, wall.lengthPx);
    out.push({ a, b, radius: (wall.widthPx ?? WALL_HALF_THICKNESS * 2) / 2 + (wall.tolerancePx ?? 0) + CAR_RADIUS });
  }
  for (const arc of state.arcs) {
    if (arc.team === team || arc.disabledUntil > now) continue;
    out.push({ a: arc.pylon1, b: arc.pylon2, radius: CAR_RADIUS + WALL_HALF_THICKNESS });
  }
  for (const t of Object.values(state.tangibles)) {
    if (!t.active || t.status !== 'placed' || t.kind !== 'pylon') continue;
    const at = { x: t.x * config.logicalWidth, y: t.y * config.logicalHeight };
    out.push({ a: at, b: at, radius: config.pylonFieldRadiusPx + CAR_RADIUS });
  }
  for (const stone of state.stones) out.push({ a: stone.target, b: stone.target, radius: config.stoneRadiusPx + CAR_RADIUS });
  return out;
}

/** Demi-largeur de piste utilisable par le centre de la voiture sur les échantillons donnés. */
export function usableReach(samples: readonly TrackSample[]): number {
  const half = samples.reduce((least, sample) => Math.min(least, sample.half), Infinity);
  return Math.max(0, half - CAR_RADIUS - EDGE_PX);
}

/** Marge restante au pire point du trajet à ce décalage : négative si la voiture toucherait une zone. */
function clearance(samples: readonly TrackSample[], hazards: readonly Hazard[], lane: number): number {
  let worst = Infinity;
  for (const sample of samples) {
    const point = { x: sample.at.x + sample.normal.x * lane, y: sample.at.y + sample.normal.y * lane };
    for (const hazard of hazards) worst = Math.min(worst, distToSegment(point, hazard.a, hazard.b) - hazard.radius - MARGIN_PX);
  }
  return worst;
}

/**
 * Choisit le décalage libre le plus proche de la voie souhaitée ; si aucune voie n'est libre, celle qui passe le plus loin des obstacles.
 * Sans obstacle, la voie souhaitée est gardée (bornée à la largeur de piste).
 */
export function chooseLane(samples: readonly TrackSample[], hazards: readonly Hazard[], preferred: number): number {
  const reach = usableReach(samples);
  const wanted = Math.max(-reach, Math.min(reach, preferred));
  if (!hazards.length || !samples.length) return wanted;
  const lanes = [wanted, ...FRACTIONS.map(f => f * reach)].sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  let best = { lane: wanted, margin: -Infinity };
  for (const lane of lanes) {
    const margin = clearance(samples, hazards, lane);
    if (margin >= 0) return lane;
    if (margin > best.margin) best = { lane, margin };
  }
  return best.lane;
}
