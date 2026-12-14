/**
 * Postes de l'équipe ordinateur (mode VS CPU) : à la place des commandes, une plaque dans le coin du poste avec l'état de la voiture IA.
 * Liens : client-table/ui/HUD.ts (appel), server/layout.ts (PANELS), server/modes/cpu/vsCpuFlow.ts (équipe IA).
 * Le texte est orienté vers l'angle de la table qu'il occupe, comme les autres postes.
 */
import type { GameState, ItemKind } from '../../server/types.js';
import { PANELS, PANEL_H, panelWidth } from '../../server/layout.js';
import { TEAM_COLOR } from '../view.js';
import { themeLook, type ThemeId } from '../themes/themes.js';
import { icon } from './icons.js';
import type { Ctx } from '../renderer/rendererTypes.js';

const ITEM_LABEL: Record<ItemKind, string> = { slingshot: 'LANCE-PIERRE', boost: 'BOOST', ink: 'ENCRE' };
const LEVEL_LABEL = { easy: 'FACILE', medium: 'MOYEN', hard: 'DIFFICILE' } as const;

/** Dessine les deux plaques de l'équipe ordinateur ; ne fait rien hors du mode VS CPU. */
export function drawCpuPanels(ctx: Ctx, state: GameState, theme: ThemeId): void {
  const cpu = state.vsCpu;
  if (!cpu) return;
  const look = themeLook(theme), color = TEAM_COLOR[cpu.team], car = state.cars[cpu.team];
  for (const panel of PANELS.filter(p => p.team === cpu.team)) {
    const w = panelWidth(panel.role), pilot = panel.role === 'pilot';
    ctx.save();
    ctx.translate(panel.cx, panel.cy);
    ctx.rotate(panel.rot);
    ctx.fillStyle = look.panel + 'e6';
    ctx.strokeStyle = color + 'aa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -PANEL_H / 2, w, PANEL_H, look.radius);
    ctx.fill();
    ctx.stroke();
    icon(ctx, pilot ? 'wheel' : 'power', -w / 2 + 40, -PANEL_H / 2 + 36, 30, color);
    ctx.textAlign = 'left';
    ctx.fillStyle = look.ink;
    ctx.font = '800 22px system-ui';
    ctx.fillText(pilot ? 'PILOTE IA' : 'COPILOTE IA', -w / 2 + 66, -PANEL_H / 2 + 44);
    ctx.fillStyle = look.ink + 'aa';
    ctx.font = '600 15px system-ui';
    ctx.fillText(`ORDINATEUR · ${LEVEL_LABEL[state.params.difficulty]}`, -w / 2 + 24, -PANEL_H / 2 + 74);
    ctx.fillStyle = look.ink;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(pilot ? `${Math.min(state.params.lapsToWin, car.lap + 1)}/${state.params.lapsToWin} tours · ${Math.round(car.hp)} PV`
      : car.disabled ? 'EN RÉPARATION' : car.heldItem ? ITEM_LABEL[car.heldItem] : 'STOCK VIDE', -w / 2 + 24, PANEL_H / 2 - 30);
    ctx.restore();
  }
}
