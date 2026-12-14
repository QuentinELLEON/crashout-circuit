/**
 * Tache d'encre plein écran : une couche qui laisse passer les touchers, posée sur l'écran du pilote téléphone et sur la vue cockpit du spectateur.
 * Liens : client-shared/inkStain.ts (dessin), client-phone/pilot/views/PilotViewport.ts, client-spectator/main.ts (appelants).
 */
import { drawInkStain, inkOpacity } from './inkStain.js';

/** Taille des taches plein écran : environ un cinquième de l'écran reste couvert (la taille varie avec le carré de ce facteur : 0,57 couvrait 36 %, 1 couvre 71 %), pour garder la route lisible. */
const SCREEN_INK_SCALE = 0.42;

/** Opacité maximale de la couche plein écran : la route reste devinée à travers l'encre, même au premier instant. */
const SCREEN_INK_MAX_OPACITY = 0.82;

/** Réglages de la couche : ordre d'empilement et élément après lequel l'insérer (fin de page par défaut). */
export interface InkOverlayOptions { zIndex?: number; after?: HTMLElement }

/** Couche de dessin fixe au-dessus de l'écran, créée à la demande. */
export class InkOverlay {
  private readonly canvas = document.createElement('canvas');
  private drawnFor = 0;
  private attached = false;

  constructor(private readonly options: InkOverlayOptions = {}) {
    this.canvas.className = 'ink-overlay';
    this.canvas.hidden = true;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = `position:fixed;inset:0;width:100vw;height:100dvh;z-index:${options.zIndex ?? 40};pointer-events:none;touch-action:none`;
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
      if (this.options.after) this.options.after.after(this.canvas);
      else document.body.append(this.canvas);
      this.attached = true;
    }
    const width = window.innerWidth, height = window.innerHeight;
    if (this.drawnFor !== inkUntil || this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      drawInkStain(this.canvas.getContext('2d')!, { x: 0, y: 0, w: width, h: height }, inkUntil, 1, SCREEN_INK_SCALE);
      this.drawnFor = inkUntil;
    }
    this.canvas.style.opacity = String(opacity * SCREEN_INK_MAX_OPACITY);
    this.canvas.hidden = false;
  }

  /** Retire la couche de la page à la fermeture de l'écran. */
  close(): void {
    this.canvas.remove();
    this.attached = false;
  }
}
