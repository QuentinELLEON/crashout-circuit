/**
 * Valide la prise d’un tangible par ses contacts physiques et en déduit son centre et son angle.
 * Le pylône se prend par 2 contacts (centre seulement, pose non orientée, angle figé à 0).
 * Le mur se prend par 3 contacts, comme ses 3 pieds réels : les deux plus écartés sont ses
 * extrémités (le grand axe) ; le troisième — plus proche d’une extrémité que de l’autre — lève
 * l’ambiguïté à 180° au lieu d’un angle modulo 180° dépendant de l’ordre des contacts.
 * Liens : server/layout.ts, server/types.ts, server/tangibles/tangibles.ts, server/tangibles/tangibleGeometry.ts.
 * Référencé notamment par client-table/gesture/GestureRecognizer.ts, client-table/ui/TangibleTouchPreview.ts,
 * server/rules/GameRules.ts.
 */
import type { GameParams, Tangible, Vec2 } from '../types.js';
import type { PanelLayout } from '../layout.js';
import { validTangiblePose } from './tangibles.js';
import type { TangiblePose } from './tangibleGeometry.js';

export const TANGIBLE_WAIT_MS = 20_000;
export const TANGIBLE_SETTLE_MS = 90;
export const TANGIBLE_CONTACT_GRACE_MS = 1600;

/** Nombre de contacts attendus pour prendre ce tangible : 3 pour le mur (ses 3 pieds), 2 pour un pylône. */
export function tangibleTouchCount(kind: Tangible['kind']): number { return kind === 'wall' ? 3 : 2; }

/** Trouve, parmi 3 points, les deux extrémités (les plus écartées) et le pied décalé restant. */
function splitWallPoints(points: readonly [Vec2, Vec2, Vec2]) {
  const [p0, p1, p2] = points;
  const candidates: [Vec2, Vec2, Vec2][] = [[p0, p1, p2], [p0, p2, p1], [p1, p2, p0]];
  let best = candidates[0], bestSpan = -1;
  for (const candidate of candidates) {
    const [a, b] = candidate, span = Math.hypot(b.x - a.x, b.y - a.y);
    if (span > bestSpan) { bestSpan = span; best = candidate; }
  }
  const [endA, endB, offset] = best;
  return { endA, endB, offset, span: bestSpan };
}

/** Calcule et valide le centre et l’angle (0–360°) du mur à partir de ses 3 pieds. */
function wallTouchPose(points: readonly [Vec2, Vec2, Vec2], p: GameParams, panels: readonly PanelLayout[] | undefined, pxPerMm: number): TangiblePose | null {
  const { endA, endB, offset, span } = splitWallPoints(points);
  // Tolerate the model's real spacing and some play, but reject a palm split or two distant players.
  if (span < 10 * pxPerMm || span > 180 * pxPerMm) return null;
  const distToA = Math.hypot(offset.x - endA.x, offset.y - endA.y);
  const distToB = Math.hypot(offset.x - endB.x, offset.y - endB.y);
  if (Math.abs(distToA - distToB) < 1e-6) return null; // le pied décalé doit être visiblement plus proche d’une extrémité
  // Pointe de l’extrémité la plus loin du pied décalé vers celle la plus proche :
  // direction stable, indépendante de l’ordre d’arrivée des contacts.
  const [from, to] = distToA < distToB ? [endB, endA] : [endA, endB];
  const angle = ((Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI) + 360) % 360;
  const pose = { x: (endA.x + endB.x) / 2 / p.logicalWidth, y: (endA.y + endB.y) / 2 / p.logicalHeight, angle };
  return validTangiblePose('wall', pose, p, panels) ? pose : null;
}

/** Calcule et valide le centre du tangible (et, pour le mur, son angle) à partir de ses contacts physiques. */
export function tangibleTouchPose(kind: Tangible['kind'], points: readonly Vec2[], p: GameParams, panels?: readonly PanelLayout[]): TangiblePose | null {
  if (points.length !== tangibleTouchCount(kind) || points.some(v => !v || ![v.x, v.y].every(Number.isFinite))) return null;
  // Les fenêtres HUD sont dessinées au-dessus de la piste : elles ne doivent pas interdire
  // une pose physique qui les recouvre partiellement. Seules les limites réelles de la table comptent.
  if (points.some(v => v.x < 0 || v.y < 0 || v.x > p.logicalWidth || v.y > p.logicalHeight)) return null;
  const pxPerMm = p.pylonBasePx / 32;
  if (kind === 'wall') return wallTouchPose(points as readonly [Vec2, Vec2, Vec2], p, panels, pxPerMm);
  const [a, b] = points;
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  // Tolerate grips and fingertip sizes, but reject a palm split or two distant players.
  if (distance < 10 * pxPerMm || distance > 180 * pxPerMm) return null;
  const pose = { x: (a.x + b.x) / 2 / p.logicalWidth, y: (a.y + b.y) / 2 / p.logicalHeight, angle: 0 };
  return validTangiblePose(kind, pose, p, panels) ? pose : null;
}
