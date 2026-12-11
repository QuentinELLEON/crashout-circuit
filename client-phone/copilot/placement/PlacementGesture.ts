/**
 * Transforme un appui, un tracé ou une inclinaison en brouillon de pose.
 * Liens : AccessiblePlacement.ts, TiltAim.ts, placementInput.ts.
 */
import type { GameParams, GameState, RemotePlacementTarget, Vec2 } from '../../../server/types.js';
import { prepareRemotePlacement } from '../../../server/rules/gameplay/remotePlacementGeometry.js';
import { remoteBoostWidth } from '../../../server/track/boostGeometry.js';
import { bearing, tracedPlacement, usesTrace } from './placementInput.js';
import type { TiltAim } from './TiltAim.js';

const HOLD_MS = 150;
const DRAG_DISTANCE = 24;
const TRACE_PIXELS = 12;
type Held = { start: Vec2; contact: Vec2; current: Vec2; before: RemotePlacementTarget; since: number; minTrace: number };
type Release = { action: 'confirm' | 'manual-aim' }
  | { action: 'short-press' | 'short-trace'; before: RemotePlacementTarget };

export class PlacementGesture {
  private held: Held | null = null;

  constructor(private readonly tilt: TiltAim) {}

  /** Indique qu'un contact prépare un brouillon qu'il peut encore annuler. */
  get active(): boolean { return !!this.held; }

  /** Expose le segment visible jusqu'au relâchement, quelle que soit la courbe du geste. */
  get trace(): [Vec2, Vec2] | null {
    return this.held && usesTrace(this.held.before) ? [this.held.start, this.held.current] : null;
  }

  /** Fixe le repère du tracé ou le point de départ du tir. */
  begin(point: Vec2, before: RemotePlacementTarget, params: GameParams, state?: GameState, worldPerPixel = 1): void {
    const start = before.kind === 'slingshot' ? shotOrigin(point, before, params, state) : point;
    this.held = { start, contact: point, current: point, before, since: performance.now(), minTrace: TRACE_PIXELS * worldPerPixel };
    if (before.kind === 'slingshot') this.tilt.begin();
  }

  /** Construit l'aperçu courant à partir du contact capturé. */
  project(point: Vec2, params: GameParams): RemotePlacementTarget | null {
    if (!this.held) return null;
    const { before, start, contact, minTrace } = this.held;
    this.held.current = point;
    if (before.kind === 'slingshot') {
      const direction = isDrag(this.held) ? bearing(contact, point) : aimBearing(start, params) + (this.tilt.offset() ?? 0);
      return { ...before, pos: start, angle: direction };
    }
    if (before.kind === 'tangible' && before.id !== 1) return { ...before, pos: point };
    const trace = tracedPlacement(start, point);
    if (trace.length < minTrace) return before;
    const pose = { pos: trace.pos, angle: trace.angle };
    return before.kind === 'boost'
      ? { ...before, ...pose, width: Math.min(trace.length, remoteBoostWidth(params)) }
      : { ...before, ...pose, lengthPx: Math.min(trace.length, params.wallLengthPx) };
  }

  /** Recalcule la direction du tir sans modifier son point de départ. */
  projectTilt(params: GameParams): RemotePlacementTarget | null {
    return this.held?.before.kind === 'slingshot' ? this.project(this.held.current, params) : null;
  }

  /** Confirme une pose ou un tir visé au relâchement. */
  release(): Release {
    const held = this.held, aimed = held?.before.kind === 'slingshot' && this.tilt.offset() !== null;
    this.cancel();
    if (held?.before.kind === 'slingshot') {
      if (isDrag(held)) return { action: 'confirm' };
      if (performance.now() - held.since < HOLD_MS) return { action: 'short-press', before: held.before };
      return { action: aimed ? 'confirm' : 'manual-aim' };
    }
    if (held && usesTrace(held.before)
      && Math.hypot(held.current.x - held.start.x, held.current.y - held.start.y) < held.minTrace) {
      return { action: 'short-trace', before: held.before };
    }
    return { action: 'confirm' };
  }

  /** Termine le geste et retourne le brouillon antérieur pour une annulation. */
  cancel(): RemotePlacementTarget | null {
    const before = this.held?.before ?? null;
    this.held = null;
    this.tilt.end();
    return before;
  }
}

/** Distingue un glissé de la légère dérive d’un appui immobile. */
function isDrag({ contact, current }: Held): boolean {
  return Math.hypot(current.x - contact.x, current.y - contact.y) >= DRAG_DISTANCE;
}

/** Recale uniquement un appui de la marge, en respectant les zones protégées. */
function shotOrigin(point: Vec2, before: Extract<RemotePlacementTarget, {kind: 'slingshot'}>,
  params: GameParams, state?: GameState): Vec2 {
  const { logicalWidth: width, logicalHeight: height } = params;
  const edge = { x: Math.max(0, Math.min(width, point.x)), y: Math.max(0, Math.min(height, point.y)) };
  if (!state || (point.x === edge.x && point.y === edge.y)) return edge;
  const canAim = (pos: Vec2) => !('reason' in prepareRemotePlacement(state, { ...before, pos, angle: aimBearing(pos, params) }));
  if (canAim(edge)) return edge;

  // Le bord projeté peut tomber devant la réserve ou un poste. Cherche le point jouable
  // le plus proche le long du contour, sans relâcher les validations du serveur.
  let best = edge, nearest = Infinity;
  const consider = (x: number, y: number) => {
    const distance = Math.hypot(x - point.x, y - point.y);
    if (distance < nearest && canAim({ x, y })) {
      best = { x, y };
      nearest = distance;
    }
  };
  for (let x = 0; x <= width; x += 2) { consider(x, 0); consider(x, height); }
  for (let y = 0; y <= height; y += 2) { consider(0, y); consider(width, y); }
  return best;
}

/** Oriente par défaut le lance-pierre vers le centre de la carte. */
export function aimBearing(pos: Vec2, params: GameParams): number {
  return bearing(pos, { x: params.logicalWidth / 2, y: params.logicalHeight / 2 });
}
