/** Dessine les murs et piliers Rétro avec un relief de 12 unités et une lumière en haut à gauche. */
import { RETRO } from '../../../client-shared/raceMap/retroPalette.js';

/** Projette un prisme depuis son emprise au sol. Le cap correspond à celui du tangible. */
export function paintRetroTangible(ctx: CanvasRenderingContext2D, width: number, depth: number, angle: number, pylon = false): void {
  const left = -width / 2, top = -depth / 2;
  const dx = Math.cos(angle) * 5 + Math.sin(angle) * 7;
  const dy = -Math.sin(angle) * 5 + Math.cos(angle) * 7;
  ctx.fillStyle = '#1b182055'; ctx.fillRect(left + dx, top + dy, width, depth);
  ctx.fillStyle = pylon ? '#414567' : '#804432'; ctx.fillRect(left, top - 12, width, depth + 12);
  ctx.fillStyle = pylon ? '#b5c2fa' : '#e5a464'; ctx.fillRect(left, top - 12, width, depth);
  ctx.fillStyle = RETRO.white; ctx.fillRect(left, top - 12, width, Math.min(3, depth));
  ctx.fillStyle = pylon ? RETRO.blue : RETRO.curb;
  ctx.fillRect(left + width / 4, top - 12 + depth / 3, width / 2, depth / 3);
}
