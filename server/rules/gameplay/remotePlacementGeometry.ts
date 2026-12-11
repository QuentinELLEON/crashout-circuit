/**
 * Prépare la géométrie d'une action à distance pour le serveur et l'aperçu mobile.
 * Liens : server/tangibles/tangibleTouch.ts, server/track/boostGeometry.ts, server/geometry.ts.
 */
import type { GameParams, GameState, PlacementFailure, RemotePlacementTarget, Vec2 } from '../../types.js';
import { isInsideTrackRibbon, segmentsIntersect, slingshotShot } from '../../geometry.js';
import { insidePanel, inTangibleDepot, TANGIBLE_DEPOT, type PanelLayout } from '../../layout.js';
import { tablePanels } from '../../tableStations.js';
import { tangibleDefinition, validTangiblePose, type TangibleId } from '../../tangibles/tangibles.js';
import { tangibleTouchPose } from '../../tangibles/tangibleTouch.js';
import { wallCorners, wallEndpoints, type TangiblePose } from '../../tangibles/tangibleGeometry.js';
import { orientTracedBoostGate, remoteBoostWidth } from '../../track/boostGeometry.js';
import { armedPickup } from '../armedPickup.js';

type Failure = { reason: PlacementFailure };
export type PreparedPlacement = Failure
  | { kind: 'tangible'; id: TangibleId; pose: TangiblePose; a: Vec2; b: Vec2 }
  | { kind: 'boost'; gate: ReturnType<typeof orientTracedBoostGate> }
  | { kind: 'slingshot'; anchor: Vec2; pouch: Vec2; shot: ReturnType<typeof slingshotShot> };

/** Valide la géométrie finale de la pose à distance. */
export function prepareRemotePlacement(state: GameState, target: RemotePlacementTarget): PreparedPlacement {
  if (state.phase !== 'RACE' || !state.track) return { reason: 'phase' };
  if (state.tangiblePlacement) return { reason: 'busy' };
  if (!target || !inTable(target.pos, state.params)) return { reason: 'outside-table' };
  if (!Number.isFinite(target.angle)) return { reason: 'invalid' };
  const panels = tablePanels(state);
  if (blocked(target.pos, panels)) return { reason: 'blocked-zone' };
  if (target.kind === 'tangible') return prepareTangible(state, target, panels);
  if (target.kind !== 'boost' && target.kind !== 'slingshot') return { reason: 'invalid' };
  if (state.hybridSlingshot?.pouch) return { reason: 'busy' };
  const armed = armedPickup(state);
  if (armed?.kind !== target.kind || armed.team !== target.arm?.team || armed.version !== target.arm?.version) {
    return { reason: 'not-armed' };
  }
  return target.kind === 'boost' ? prepareBoost(state, target, panels) : prepareShot(state.params, target, panels);
}

/** Prépare le mur selon son tracé ou conserve le grip du pilier centré. */
function prepareTangible(state: GameState, target: Extract<RemotePlacementTarget, { kind: 'tangible' }>,
  panels: readonly PanelLayout[]): PreparedPlacement {
  if (state.tangiblePlacementMode !== 'touch') return { reason: 'wrong-mode' };
  const definition = tangibleDefinition(target.id);
  if (!definition) return { reason: 'invalid' };
  if (definition.kind === 'wall') return prepareWall(target, state.params, panels);
  const grip = 60 * state.params.pylonBasePx / 32;
  const [a, b] = wallEndpoints(target.pos, 0, grip);
  if (![a, b].every(point => inTable(point, state.params))) return { reason: 'outside-table' };
  const pose = tangibleTouchPose(definition.kind, a, b, state.params, panels);
  if (!pose || [a, b].some(point => blocked(point, panels))) return { reason: 'blocked-zone' };
  return { kind: 'tangible', id: target.id, pose, a, b };
}

/** Vérifie le rectangle du mur tracé et conserve sa longueur dans la pose. */
function prepareWall(target: Extract<RemotePlacementTarget, {kind: 'tangible'}>, params: GameParams,
  panels: readonly PanelLayout[]): PreparedPlacement {
  const requested = target.lengthPx === undefined ? params.wallLengthPx : target.lengthPx;
  if (!Number.isFinite(requested) || requested < 1e-6) return { reason: 'invalid' };
  const lengthPx = Math.min(requested, params.wallLengthPx);
  const angle = ((target.angle % 180) + 180) % 180;
  const failure = checkFootprint(target.pos, angle, lengthPx, params.wallWidthPx, params, panels);
  if (failure) return failure;
  const [a, b] = wallEndpoints(target.pos, angle, lengthPx);
  const pose = { x: target.pos.x / params.logicalWidth, y: target.pos.y / params.logicalHeight, angle, lengthPx };
  return { kind: 'tangible', id: target.id, pose, a, b };
}

/** Conserve l'angle du tracé et borne la longueur du corridor à sa taille maximale. */
function prepareBoost(state: GameState, target: Extract<RemotePlacementTarget, { kind: 'boost' }>,
  panels: readonly PanelLayout[]): PreparedPlacement {
  const { width, pos, angle } = target, { params } = state;
  if (!Number.isFinite(width) || width < 1e-6) return { reason: 'invalid' };
  if (!isInsideTrackRibbon(pos, state.track!, 0)) return { reason: 'outside-track' };
  const length = Math.min(width, remoteBoostWidth(params));
  const [a, b] = wallEndpoints(pos, angle, length);
  const gate = orientTracedBoostGate(a, b, state.track!);
  const center = { x: pos.x + gate.dir.x * gate.depth / 2, y: pos.y + gate.dir.y * gate.depth / 2 };
  return checkFootprint(center, angle, length, gate.depth, params, panels) ?? { kind: 'boost', gate };
}

/** Contrôle l'emprise après le plafonnement, y compris les bords et la réserve. */
function checkFootprint(center: Vec2, angle: number, length: number, width: number, params: GameParams,
  panels: readonly PanelLayout[]): Failure | undefined {
  const corners = wallCorners(center, angle, length, width);
  if (corners.some(point => !inTable(point, params))) return { reason: 'outside-table' };
  const pose = { x: center.x / params.logicalWidth, y: center.y / params.logicalHeight, angle, lengthPx: length };
  const dimensions = { ...params, wallWidthPx: width };
  if (!validTangiblePose('wall', pose, dimensions, panels) || crossesDepot(corners, center, angle, length, width)) {
    return { reason: 'blocked-zone' };
  }
}

/** Détecte aussi un recouvrement par les arêtes lorsque les coins du tracé restent hors réserve. */
function crossesDepot(corners: Vec2[], center: Vec2, angle: number, length: number, width: number): boolean {
  const { x, y, w, h } = TANGIBLE_DEPOT, axis = unit(angle);
  const depot = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  return corners.some(inTangibleDepot) || depot.some((point, i) => {
    const dx = point.x - center.x, dy = point.y - center.y;
    if (Math.abs(dx * axis.x + dy * axis.y) <= length / 2 && Math.abs(dy * axis.x - dx * axis.y) <= width / 2) return true;
    return corners.some((corner, j) => segmentsIntersect(point, depot[(i + 1) % 4], corner, corners[(j + 1) % 4]));
  });
}

/** Calcule la traction et l'impact réels depuis la poche et l'angle choisis. */
function prepareShot(params: GameParams, target: Extract<RemotePlacementTarget, { kind: 'slingshot' }>,
  panels: readonly PanelLayout[]): PreparedPlacement {
  if (!Number.isFinite(target.power) || target.power < 0 || target.power > 1) return { reason: 'invalid' };
  const pull = params.slingMinPullPx + Math.max(1e-7, (params.slingMaxPullPx - params.slingMinPullPx) * target.power);
  const direction = unit(target.angle);
  const pouch = target.pos;
  const anchor = { x: pouch.x + direction.x * pull, y: pouch.y + direction.y * pull };
  if (!inTable(anchor, params)) return { reason: 'out-of-range' };
  if (blocked(anchor, panels)) return { reason: 'blocked-zone' };
  const shot = slingshotShot(anchor, pouch, params);
  return shot.valid ? { kind: 'slingshot', anchor, pouch, shot } : { reason: 'out-of-range' };
}

/** Écarte les coordonnées non finies et les contacts hors de la table. */
function inTable(point: Vec2 | undefined, params: GameParams): point is Vec2 {
  return !!point && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.y >= 0 && point.x <= params.logicalWidth && point.y <= params.logicalHeight;
}

/** Protège les commandes physiques et la réserve neutre. */
function blocked(point: Vec2, panels: readonly PanelLayout[]): boolean {
  return insidePanel(point, 0, panels) || inTangibleDepot(point);
}

/** Convertit les degrés en vecteur unitaire dans les axes de la carte. */
function unit(degrees: number): Vec2 {
  const radians = (degrees % 360) * Math.PI / 180;
  return { x: Math.cos(radians), y: Math.sin(radians) };
}
