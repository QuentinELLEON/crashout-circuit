/**
 * Tache d'encre sur l'écran du pilote téléphone : une couche plein écran qui laisse passer les touchers du volant.
 * Liens : client-shared/inkStain.ts (dessin), client-phone/pilot/views/PilotViewport.ts (appelant).
 */
import { drawInkStain, inkOpacity } from '../../../client-shared/inkStain.js';

/** Couche de dessin fixe au-dessus de l'écran de pilotage, créée à la demande. */
export class PilotInk {
  private readonly canvas = document.createElement('canvas');
  private drawnFor = 0;
  private attached = false;

  constructor() {
    this.canvas.className = 'pilot-ink';
    this.canvas.hidden = true;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  /** Affiche, redessine ou retire la tache selon la fin d'effet reçue du serveur. */
  update(inkUntil: number, now: number, visible: boolean): void {
    const opacity = visible ? inkOpacity(inkUntil, now) : 0;
    if (opacity <= 0) {
      this.canvas.hidden = true;
      this.drawnFor = 0;
      return;
    }
    if (!this.attached) {
      document.body.append(this.canvas);
      this.attached = true;
    }
    const width = window.innerWidth, height = window.innerHeight;
    if (this.drawnFor !== inkUntil || this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      drawInkStain(this.canvas.getContext('2d')!, { x: 0, y: 0, w: width, h: height }, inkUntil, 1);
      this.drawnFor = inkUntil;
    }
    this.canvas.style.opacity = String(opacity);
    this.canvas.hidden = false;
  }

  /** Retire la couche de la page à la fermeture de l'écran. */
  close(): void {
    this.canvas.remove();
    this.attached = false;
  }
}
