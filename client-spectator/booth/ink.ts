/** Formes de la cabine dessinées dans son repère logique. */
type Ctx = CanvasRenderingContext2D;

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, fill: string, stroke?: string): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

export function poly(ctx: Ctx, points: readonly (readonly [number, number])[], color: string): void {
  const [first, ...rest] = points;
  ctx.beginPath(); ctx.moveTo(...first);
  for (const point of rest) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}
