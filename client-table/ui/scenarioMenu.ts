/**
 * Menu SCÉNARIOS de l'accueil : une liste de cartes lisible depuis les deux grands côtés de la table, avec le choix du mode.
 * Chaque moitié de l'écran porte le menu complet, orienté vers ses joueurs ; un toucher sur l'une ou l'autre choisit le scénario.
 * Liens : server/scenarios/catalog/index.ts, client-table/renderer/screenOverlays.ts, client-table/gesture/contactDown.ts.
 * Référencé par client-table/renderer/screenOverlays.ts, client-table/gesture/contactDown.ts, client-table/view.ts.
 */
import type { ScenarioMode, Vec2 } from '../../server/types.js';
import { LOGICAL_W, LOGICAL_H } from '../../server/layout.js';
import { SCENARIOS } from '../../server/scenarios/catalog/index.js';

type Ctx = CanvasRenderingContext2D;
type Rect = { x: number; y: number; w: number; h: number };

/** Cible d'un toucher dans le menu. */
export type ScenarioMenuTarget = { kind: 'scenario'; id: string } | { kind: 'mode'; mode: ScenarioMode } | { kind: 'back' };

const COLUMNS = 4, CARD_W = 440, CARD_H = 124, GAP = 16, TOP = 112, ROW = CARD_H + GAP;
const LEFT = -((COLUMNS * CARD_W + (COLUMNS - 1) * GAP) / 2);
export const SCENARIO_MODES: ReadonlyArray<{ mode: ScenarioMode; label: string; box: Rect }> = [
  { mode: 'demo', label: 'DÉMONSTRATION', box: { x: -300, y: 24, w: 290, h: 62 } },
  { mode: 'eval', label: 'ÉVALUATION', box: { x: 10, y: 24, w: 290, h: 62 } },
];
export const SCENARIO_BACK: Rect = { x: 704, y: 24, w: 200, h: 62 };

/** Rectangle de la carte du scénario d'indice donné, dans le repère local d'une moitié (origine au centre de la table). */
export function scenarioCardRect(index: number): Rect {
  return { x: LEFT + (index % COLUMNS) * (CARD_W + GAP), y: TOP + Math.floor(index / COLUMNS) * ROW, w: CARD_W, h: CARD_H };
}

/** Ramène un point de la table dans le repère local de la moitié qui le contient (la moitié haute est tournée de 180°). */
function toHalf(p: Vec2): Vec2 {
  const dx = p.x - LOGICAL_W / 2, dy = p.y - LOGICAL_H / 2;
  return dy >= 0 ? { x: dx, y: dy } : { x: -dx, y: -dy };
}

const inside = (p: Vec2, r: Rect): boolean => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Retrouve l'élément du menu touché, quelle que soit la moitié de la table. */
export function scenarioMenuHit(p: Vec2): ScenarioMenuTarget | null {
  const local = toHalf(p);
  if (inside(local, SCENARIO_BACK)) return { kind: 'back' };
  for (const { mode, box } of SCENARIO_MODES) if (inside(local, box)) return { kind: 'mode', mode };
  const index = SCENARIOS.findIndex((_, i) => inside(local, scenarioCardRect(i)));
  return index >= 0 ? { kind: 'scenario', id: SCENARIOS[index].id } : null;
}

/** Coupe un texte sur au plus deux lignes de la largeur donnée, avec points de suspension si besoin. */
function wrapTwoLines(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  if (lines.length <= 2) return lines;
  let last = `${lines[1]} ${lines.slice(2).join(' ')}`;
  while (last.length > 1 && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  return [lines[0], `${last.trimEnd()}…`];
}

/** Dessine une moitié du menu dans son repère local. */
function drawHalf(ctx: Ctx, mode: ScenarioMode): void {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff'; ctx.font = '800 34px system-ui';
  ctx.fillText('SCÉNARIOS', LEFT, 66);
  for (const { mode: value, label, box } of SCENARIO_MODES) {
    const on = value === mode, color = value === 'demo' ? '#00e5ff' : '#ffce66';
    ctx.fillStyle = on ? `${color}30` : '#ffffff0c'; ctx.strokeStyle = on ? color : '#5a7080'; ctx.lineWidth = on ? 3 : 1.5;
    ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = on ? '#fff' : '#9fb4c0'; ctx.font = '700 20px system-ui';
    ctx.fillText(label, box.x + box.w / 2, box.y + 39);
  }
  ctx.strokeStyle = '#5a7080'; ctx.lineWidth = 1.5; ctx.fillStyle = '#ffffff0c';
  ctx.beginPath(); ctx.roundRect(SCENARIO_BACK.x, SCENARIO_BACK.y, SCENARIO_BACK.w, SCENARIO_BACK.h, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c6d4db'; ctx.font = '700 20px system-ui';
  ctx.fillText('‹ RETOUR', SCENARIO_BACK.x + SCENARIO_BACK.w / 2, SCENARIO_BACK.y + 39);
  SCENARIOS.forEach((def, i) => drawCard(ctx, def, scenarioCardRect(i), mode));
}

/** Dessine la carte d'un scénario : identifiant, titre, résumé sur deux lignes, durée et appareils. */
function drawCard(ctx: Ctx, def: (typeof SCENARIOS)[number], r: Rect, mode: ScenarioMode): void {
  const color = mode === 'demo' ? '#00e5ff' : '#ffce66';
  ctx.fillStyle = `${color}14`; ctx.strokeStyle = `${color}99`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = color; ctx.font = '800 22px monospace'; ctx.fillText(def.id, r.x + 16, r.y + 30);
  ctx.fillStyle = '#fff'; ctx.font = '700 20px system-ui'; ctx.fillText(def.title, r.x + 70, r.y + 30, r.w - 86);
  ctx.fillStyle = '#c3d3dc'; ctx.font = '14px system-ui';
  wrapTwoLines(ctx, def.summary, r.w - 32).forEach((line, i) => ctx.fillText(line, r.x + 16, r.y + 56 + i * 18));
  ctx.fillStyle = '#8fa9b5'; ctx.font = '13px system-ui';
  ctx.fillText(`${def.durationMin} min · ${def.devices.join(', ')}`, r.x + 16, r.y + 112, r.w - 32);
}

/** Dessine le menu complet : une moitié orientée vers chaque grand côté de la table. */
export function drawScenarioMenu(ctx: Ctx, mode: ScenarioMode): void {
  ctx.save();
  ctx.fillStyle = '#06101df0'; ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  for (const rotation of [0, Math.PI]) {
    ctx.save(); ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2); ctx.rotate(rotation);
    drawHalf(ctx, mode);
    ctx.restore();
  }
  ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 1; ctx.setLineDash([8, 10]);
  ctx.beginPath(); ctx.moveTo(40, LOGICAL_H / 2); ctx.lineTo(LOGICAL_W - 40, LOGICAL_H / 2); ctx.stroke();
  ctx.restore();
}
