/** Donne au portail de boost une entrée pleine et de larges chevrons orientés dans le sens de la course. */
import { boostFrame } from '../../../server/track/boostGeometry.js';
import type { BoostGate } from '../../../server/types.js';
import { TEAM_COLOR } from '../../view.js';

/** Dessine le corridor actif dans son repère, avec un contraste indépendant du thème. */
export function paintBoostGate(ctx: CanvasRenderingContext2D, gate: BoostGate, now: number, time: number, reduced: boolean): void {
  const left = gate.expiresAt - now;
  if (left <= 0) return;
  const { across, forward, length, depth } = boostFrame(gate);
  ctx.save();
  ctx.transform(across.x, across.y, forward.x, forward.y, gate.a.x, gate.a.y);
  ctx.globalAlpha = Math.min(1, left / 750);
  ctx.fillStyle = '#302008ed'; ctx.fillRect(0, 0, length, depth);
  ctx.strokeStyle = '#fff0bd'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, length, depth);
  ctx.fillStyle = TEAM_COLOR[gate.team];
  ctx.fillRect(0, 0, length, 6);
  for (const x of [0, length - 5]) ctx.fillRect(x, 0, 5, depth);
  const count = Math.max(2, Math.min(6, Math.round(length / 55)));
  const flow = reduced ? .55 : (time / 450) % 1;
  drawChevrons(ctx, length, depth, count, 17, '#df933c');
  drawChevrons(ctx, length, depth, count, 30 + flow * 12, '#ffe4a0');
  ctx.restore();
}

/** Regroupe une rangée de flèches en un seul tracé. */
function drawChevrons(ctx: CanvasRenderingContext2D, length: number, depth: number, count: number, y: number, color: string): void {
  if (depth < 28) return;
  const centerY = Math.min(depth - 8, y), half = Math.min(15, length / count * .31);
  ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    const x = (i + .5) * length / count;
    ctx.moveTo(x - half, centerY - 5); ctx.lineTo(x, centerY + 5); ctx.lineTo(x + half, centerY - 5);
  }
  ctx.stroke();
}
