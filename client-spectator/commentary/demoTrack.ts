/** Construit l'ovale de la démonstration sans charger la configuration du serveur dans le navigateur. */
import type { TrackGeometry, Vec2 } from '../../server/types.js';
import { LOGICAL_H, LOGICAL_W } from '../../server/layout.js';

const POINTS = 96, SECTORS = 8, HALF_WIDTH = 74;

export function demoTrack(): TrackGeometry {
  const sections = Array.from({ length: POINTS }, (_, i) => {
    const angle = i * 2 * Math.PI / POINTS - Math.PI / 2;
    const x = Math.cos(angle), y = Math.sin(angle), length = Math.hypot(x / 690, y / 315);
    return {
      pos: { x: LOGICAL_W / 2 + x * 690, y: LOGICAL_H / 2 + y * 315 },
      normal: { x: x / (690 * length), y: y / (315 * length) },
    };
  });
  const centerline = sections.map(section => section.pos);
  const edge = (offset: number): Vec2[] => sections.map(({ pos, normal }) => ({
    x: pos.x + offset * normal.x, y: pos.y + offset * normal.y,
  }));
  const anchors = Array.from({ length: SECTORS }, (_, i) => i * POINTS / SECTORS);
  return {
    centerline, baseCenterline: centerline, outerEdge: edge(HALF_WIDTH), innerEdge: edge(-HALF_WIDTH),
    widths: centerline.map(() => HALF_WIDTH * 2), checkpoints: anchors.map(i => sections[i]),
    startLine: sections[0], startPositions: [centerline[0], centerline[0]], pickupPositions: [],
    featureIndices: { checkpoints: anchors, start: 0, starts: [0, 0], pickups: [] },
  };
}
