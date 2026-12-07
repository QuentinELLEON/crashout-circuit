/**
 * Produit les commandes des voitures autonomes du mode d’essai en suivant leur voie du circuit (centre décalé de ±24 px selon l’équipe) sans éviter
 * les obstacles.
 * Liens : server/geometry.ts, server/types.ts, server/config.ts.
 * Référencé par server/rules/GameRules.ts.
 */
import type { Car, Team, TrackGeometry, Vec2 } from '../types.js';
import { closestOnSegment, dist, wrapAngle } from '../geometry.js';
import { config } from '../config.js';

/** Décrit la direction et l’accélération calculées par le pilote autonome. */
export interface PilotCommand { throttle: number; steer: number }
/** Décalage latéral des deux voies de conduite automatique : les voitures roulent côte à côte, jamais superposées. */
const LANE_OFFSET_PX = 24;
/** Voie suivie par une équipe : A à gauche du sens de marche, B à droite. */
export const laneOf = (team: Team): number => team === 'A' ? LANE_OFFSET_PX : -LANE_OFFSET_PX;
/** Borne la valeur dans l’intervalle autorisé. */
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Produit les commandes des voitures autonomes du mode d’essai en suivant le centre du circuit sans éviter les obstacles. */
export class AutomaticPilot {
  private track: TrackGeometry | null = null;
  private version = -1;
  private cumulative: number[] = [];
  private length = 0;
  private indices: Partial<Record<Team, number>> = {};
  private lanes: Partial<Record<Team, number>> = {};

  /** Oublie le circuit et les repères des voitures au début d’un nouvel essai. */
  reset(): void {
    this.track = null; this.version = -1; this.indices = {}; this.lanes = {};
  }

  /** Impose une voie (décalage signé en px) à une équipe, ou rend sa voie habituelle avec `undefined`. */
  setLane(team: Team, offset: number | undefined): void { if (offset === undefined) delete this.lanes[team]; else this.lanes[team] = offset; }

  /** Indice du segment suivi par la voiture lors du dernier calcul, ou `undefined` avant le premier. */
  indexOf(team: Team): number | undefined { return this.indices[team]; }

  /** Oublie le point de suivi d’une voiture repositionnée ou réparée. */
  forget(team: Team): void { delete this.indices[team]; }

  /** Calcule une direction et une accélération vers le centre sans tenir compte des obstacles. */
  command(car: Car, track: TrackGeometry, version: number): PilotCommand {
    if (this.track !== track || this.version !== version) {
      if (this.track !== track) this.indices = {};
      this.track = track; this.version = version;
      this.cumulative = [0];
      const points = track.centerline;
      for (let i = 0; i < points.length; i++) {
        this.cumulative.push(this.cumulative[i] + dist(points[i], points[(i + 1) % points.length]));
      }
      this.length = this.cumulative.at(-1)!;
    }
    if (this.length < 1 || car.disabled) return { throttle: 0, steer: 0 };
    const points = track.centerline, n = points.length;
    const hint = this.indices[car.team];
    /** Retrouve le segment le plus proche en privilégiant la continuité du suivi de la voiture. */
    const nearest = (local: boolean) => {
      let best = { index: 0, point: points[0], distance: Infinity };
      for (let i = 0; i < n; i++) {
        if (local && hint !== undefined) {
          const gap = Math.abs(this.cumulative[i] - this.cumulative[hint]);
          if (Math.min(gap, this.length - gap) > 180) continue;
        }
        const point = closestOnSegment(car.pos, points[i], points[(i + 1) % n]);
        const distance = dist(car.pos, point);
        if (distance < best.distance) best = { index: i, point, distance };
      }
      return best;
    };
    // Keeping a local progress window prevents branch changes at a figure-eight crossing.
    // A repair can teleport to a checkpoint, in which case reacquire the nearest segment.
    let hit = nearest(hint !== undefined);
    if (hit.distance > 220) hit = nearest(false);
    this.indices[car.team] = hit.index;
    const progress = this.cumulative[hit.index] + dist(points[hit.index], hit.point);
    const lookAhead = Math.min(110, 55 + car.speed * .22);
    const center = this.at(progress + lookAhead), lane = this.lanes[car.team] ?? laneOf(car.team);
    const target = { point: { x: center.point.x - Math.sin(center.heading) * lane, y: center.point.y + Math.cos(center.heading) * lane }, heading: center.heading };
    const error = wrapAngle(Math.atan2(target.point.y - car.pos.y, target.point.x - car.pos.x) - car.angle);
    const heading = Math.atan2(points[(hit.index + 1) % n].y - points[hit.index].y,
      points[(hit.index + 1) % n].x - points[hit.index].x);
    const curvature = Math.abs(wrapAngle(target.heading - heading)) / lookAhead;
    let speed = Math.min(200, config.vMaxFwd, .7 * config.turnRate / Math.max(.001, curvature));
    // Slow a tight bend or a large post-impact heading error, without looking at the obstacle.
    if (Math.abs(error) > .9) speed = Math.min(speed, 80);
    if (Math.abs(error) > 1.6) speed = Math.min(speed, 45);
    const yaw = Math.abs(error) > Math.PI / 2 ? Math.sign(error) * config.turnRate
      : 2 * Math.max(60, car.speed) * Math.sin(error) / Math.max(1, dist(car.pos, target.point));
    const grip = Math.max(.2, Math.min(1, car.speed / 100));
    return { throttle: clamp(speed / config.vMaxFwd, 0, 1), steer: clamp(yaw / (config.turnRate * grip), -1, 1) };
  }

  /** Retrouve une cible à la distance demandée sur le circuit de suivi. */
  private at(distance: number): { point: Vec2; heading: number } {
    const along = ((distance % this.length) + this.length) % this.length;
    let lo = 0, hi = this.cumulative.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cumulative[mid] <= along) lo = mid; else hi = mid;
    }
    const points = this.track!.centerline, a = points[lo], b = points[(lo + 1) % points.length];
    const f = (along - this.cumulative[lo]) / Math.max(1e-9, this.cumulative[lo + 1] - this.cumulative[lo]);
    return { point: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, heading: Math.atan2(b.y - a.y, b.x - a.x) };
  }
}
