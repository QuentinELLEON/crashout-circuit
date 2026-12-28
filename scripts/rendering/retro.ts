/** Vérifie le canevas fixe, la palette et les seize orientations pré-rendues de la table Rétro. */
import assert from 'node:assert/strict';
import { RetroFrame } from '../../client-table/themes/retro/RetroFrame.js';
import { paintRetroKartAtlas, retroFrameIndex, RETRO_ANGLE_STEP } from '../../client-table/themes/retro/RetroKart.js';
import { RETRO, RETRO_TABLE_SIZE } from '../../client-shared/raceMap/retroPalette.js';

const angles: number[] = [];
const context = new Proxy({}, {
  get: (_target, key) => key === 'rotate' ? (angle: number) => angles.push(angle) : () => {},
});
Object.defineProperty(globalThis, 'document', { value: {
  createElement: () => ({ getContext: () => context }),
} });
const atlas = paintRetroKartAtlas('A', '#00e5ff');
assert.deepEqual([atlas.width, atlas.height], [256, 256]);
assert.deepEqual(angles.map(retroFrameIndex), Array.from({ length: 16 }, (_, i) => i));
assert.equal(retroFrameIndex(-RETRO_ANGLE_STEP), 15);
assert.equal(retroFrameIndex(Math.PI * 2), 0);
assert.ok(Object.keys(RETRO).length <= 32);

let drawn: { width: number; height: number; smoothing: boolean } | undefined;
const target = { imageSmoothingEnabled: true, save() {}, restore() { this.imageSmoothingEnabled = true; },
  drawImage(canvas: HTMLCanvasElement) {
    drawn = { width: canvas.width, height: canvas.height, smoothing: this.imageSmoothingEnabled };
  } };
new RetroFrame().draw(target as unknown as CanvasRenderingContext2D);
assert.deepEqual(drawn, { ...RETRO_TABLE_SIZE, smoothing: false });
assert.equal(target.imageSmoothingEnabled, true, 'le reste de l’interface garde ses réglages de dessin');
console.log('✓ Rétro : monde 480 × 270 sans lissage et empilement du HUD, seize caps en atlas');
