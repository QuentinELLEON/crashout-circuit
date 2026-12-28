import { LOGICAL_H, LOGICAL_W } from '../../server/layout.js';

/** Efface le revêtement sans réallouer son tampon si la taille de l'écran n'a pas changé. */
export function prepareTrackCanvas(layer: HTMLCanvasElement, { width, height }: HTMLCanvasElement): CanvasRenderingContext2D {
  if (layer.width !== width) layer.width = width;
  if (layer.height !== height) layer.height = height;
  const ctx = layer.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(width / LOGICAL_W, 0, 0, height / LOGICAL_H, 0, 0);
  return ctx;
}
