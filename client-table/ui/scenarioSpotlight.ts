/**
 * Projecteur des scénarios guidés : assombrit toute la table sauf quelques disques doux (la voiture et le poste regardés),
 * pour qu'un seul joueur et une seule interaction attirent l'œil à la fois.
 * Liens : client-table/ui/ScenarioOverlay.ts, server/layout.ts (repère logique 1920×1080).
 * Référencé par client-table/ui/ScenarioOverlay.ts.
 */
import { LOGICAL_W, LOGICAL_H } from '../../server/layout.js';

/** Disque éclairé : centre en coordonnées de la table et rayon extérieur du dégradé. */
export interface SpotlightHole { x: number; y: number; r: number }

const DIM_ALPHA = .72;
let layer: HTMLCanvasElement | undefined;

/** Peint le voile sombre troué par les disques demandés ; sans canevas hors écran (essais sous Node) il ne fait rien. */
export function drawSpotlight(ctx: CanvasRenderingContext2D, holes: SpotlightHole[]): void {
  if (typeof document === 'undefined') return;
  layer ??= Object.assign(document.createElement('canvas'), { width: LOGICAL_W, height: LOGICAL_H });
  const dim = layer.getContext('2d');
  if (!dim) return;
  dim.globalCompositeOperation = 'source-over';
  dim.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
  dim.fillStyle = `rgba(3, 9, 15, ${DIM_ALPHA})`;
  dim.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  dim.globalCompositeOperation = 'destination-out';
  for (const { x, y, r } of holes) {
    const glow = dim.createRadialGradient(x, y, r * .55, x, y, r);
    glow.addColorStop(0, 'rgba(0,0,0,1)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    dim.fillStyle = glow;
    dim.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.drawImage(layer, 0, 0);
}
