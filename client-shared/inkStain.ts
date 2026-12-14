/**
 * Dessin de la tache d'encre du bonus « encre » : mêmes éclaboussures sur l'écran du pilote téléphone et sur les commandes du pilote table.
 * Liens : server/rules/gameplay/ink/inkItem.ts (déclenchement), client-shared/inkOverlay.ts (plein écran), client-table/ui/HUD.ts.
 * La forme dépend seulement de la graine (la fin d'effet du serveur) : elle reste stable pendant toute la tache.
 */

/** Durée pendant laquelle la tache s'éclaircit avant la fin de l'effet : la vue revient progressivement, sur la moitié de l'effet. */
export const INK_FADE_MS = 2000;

/** Rectangle recouvert par la tache, dans le repère du contexte de dessin. */
export interface InkRect { x: number; y: number; w: number; h: number }

/** Opacité de la tache : pleine tant qu'il reste du temps, puis dégressive sur les dernières secondes (INK_FADE_MS). */
export function inkOpacity(inkUntil: number, now: number): number {
  return Math.max(0, Math.min(1, (inkUntil - now) / INK_FADE_MS));
}

/** Générateur pseudo-aléatoire reproductible à partir d'une graine entière. */
function seeded(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Pose une goutte irrégulière : une ellipse inclinée et une coulure vers le bas. */
function blot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, tilt: number, drip: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  ctx.fill();
  if (drip <= 0) return;
  ctx.fillRect(x - rx * .08, y, rx * .16, ry + drip);
  ctx.beginPath();
  ctx.arc(x, y + ry + drip, rx * .08, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Recouvre le rectangle de grosses taches sombres : une tache centrale large, des éclaboussures et des coulures.
 * `scale` réduit la taille des taches (1 : tache pleine, utilisée sur les commandes de la table).
 */
export function drawInkStain(ctx: CanvasRenderingContext2D, rect: InkRect, seed: number, opacity: number, scale = 1): void {
  if (opacity <= 0 || rect.w <= 0 || rect.h <= 0) return;
  const random = seeded(seed), { x, y, w, h } = rect, unit = Math.min(w, h) * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = Math.min(1, opacity);
  ctx.fillStyle = '#06040e';
  blot(ctx, x + w * (.42 + .16 * random()), y + h * (.4 + .2 * random()), w * .34 * scale, h * .32 * scale, (random() - .5) * .6, unit * .18);
  const splashes = 9 + Math.floor(random() * 5);
  for (let i = 0; i < splashes; i++) {
    const size = unit * (.1 + .22 * random());
    blot(ctx, x + w * random(), y + h * random(), size * (1 + random() * .9), size, random() * Math.PI, random() < .45 ? unit * .2 * random() : 0);
  }
  ctx.globalAlpha = Math.min(1, opacity) * .35;
  ctx.fillStyle = '#6b4fc4';
  for (let i = 0; i < 4; i++) blot(ctx, x + w * (.1 + .8 * random()), y + h * (.1 + .8 * random()), unit * (.03 + .04 * random()), unit * .02, random() * Math.PI, 0);
  ctx.restore();
}
