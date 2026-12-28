/** Transforme les dessins 2D Rétro 64 en textures de la scène 3D. */
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import type { Ctx } from '../../retroCast/brush.js';

/** Peint une fois le dessin dans une texture carrée couvrant `span` unités autour du centre demandé. */
export function drawingTexture(span: number, centerY: number, paint: (ctx: Ctx) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(128, 128);
  ctx.scale(256 / span, 256 / span);
  ctx.translate(0, -centerY);
  paint(ctx);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = NearestFilter;
  return map;
}
