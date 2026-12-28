/** Compose le monde Rétro à 480 × 270 et le reporte sous l’interface de la table. */
import { LOGICAL_H, LOGICAL_W } from '../../../server/layout.js';
import { RETRO_TABLE_SIZE } from '../../../client-shared/raceMap/retroPalette.js';

export class RetroFrame {
  private readonly canvas = document.createElement('canvas');
  private readonly context: CanvasRenderingContext2D;

  constructor() {
    this.canvas.width = RETRO_TABLE_SIZE.width;
    this.canvas.height = RETRO_TABLE_SIZE.height;
    this.context = this.canvas.getContext('2d')!;
    this.context.scale(this.canvas.width / LOGICAL_W, this.canvas.height / LOGICAL_H);
    this.context.imageSmoothingEnabled = false;
  }

  /** Efface le dernier monde dans le repère logique attendu par les couches. */
  begin(): CanvasRenderingContext2D {
    this.context.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    return this.context;
  }

  /** Agrandit les pixels sans lissage et restaure le contexte du HUD. */
  draw(target: CanvasRenderingContext2D): void {
    target.save();
    target.imageSmoothingEnabled = false;
    target.drawImage(this.canvas, 0, 0, LOGICAL_W, LOGICAL_H);
    target.restore();
  }
}
