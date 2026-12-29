/** Dessine les prises de drift et leur charge au niveau de la voiture, loin des commandes privées. */
import { panelOf, rotationTowardsTeam } from '../../server/layout.js';
import type { GameState } from '../../server/types.js';
import { driftGripRadius, driftScenario } from '../../server/protocol/pilotDrift.js';
import { driftAvailable } from '../../server/rules/gameplay/drift/driftAvailability.js';
import { TEAM_COLOR, type View } from '../view.js';

/** Indique où prendre la voiture, puis où tourner et quand la relance est prête. */
export function drawPilotFeedback(ctx: CanvasRenderingContext2D, state: GameState, view: View, now: number): void {
  if (state.phase !== 'RACE' || state.tutorial) return;
  if (driftScenario(state) && !state.scenario?.finished && now >= state.sessionStartAt) drawPracticeLabel(ctx, state, now);
  for (const team of ['A', 'B'] as const) {
    const car = state.cars[team], drift = car.drift;
    if (!driftAvailable(state, team, now)) continue;
    const stroke = view.driftStroke[team], color = TEAM_COLOR[team];
    if (stroke) drawTrace(ctx, stroke.start, stroke.end, color);
    ctx.save();
    ctx.translate(car.pos.x, car.pos.y);
    ctx.strokeStyle = '#09121a';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, driftGripRadius(state), 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (!drift && (car.driftGripUntil ?? 0) <= now) ctx.setLineDash([6, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (drift) drawProgress(ctx, rotationTowardsTeam(team, car.pos), drift.side, drift.progress);
    ctx.restore();
  }
}

/** Place l'instruction au poste Cyan, en gardant la piste dégagée pour le geste. */
function drawPracticeLabel(ctx: CanvasRenderingContext2D, state: GameState, now: number): void {
  const { cx, cy, rot } = panelOf('A', 'pilot'), car = state.cars.A;
  const success = state.scenario?.validated || (car.boostFrom === 'drift' && car.boostUntil > now);
  const label = success ? 'RELANCE RÉUSSIE' : car.drift ? 'GARDE LE DOIGT POSÉ · TOURNE AU TÉLÉPHONE'
    : (car.driftGripUntil ?? 0) > now ? 'GLISSE SUR UN CÔTÉ' : 'GLISSE DEPUIS LE CERCLE CYAN';
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.beginPath(); ctx.roundRect(-218, -25, 436, 50, 10);
  ctx.fillStyle = '#09121af5'; ctx.fill();
  ctx.strokeStyle = success ? '#88ffc2' : TEAM_COLOR.A; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '800 18px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(label, 0, 7, 412);
  ctx.restore();
}

/** Affiche le glissé observé par la table sans refaire le calcul de physique. */
function drawTrace(ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }, color: string): void {
  ctx.save();
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y);
  ctx.lineWidth = 8; ctx.strokeStyle = '#09121a'; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = color; ctx.stroke();
  ctx.beginPath(); ctx.arc(to.x, to.y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}

/** Rend la charge et la direction lisibles avec un libellé et une barre, en plus de la couleur. */
function drawProgress(ctx: CanvasRenderingContext2D, rotation: number, side: -1 | 1, progress: number): void {
  ctx.rotate(rotation);
  ctx.fillStyle = '#09121af5';
  ctx.beginPath(); ctx.roundRect(-72, -79, 144, 30, 7); ctx.fill();
  ctx.fillStyle = '#ffd276';
  ctx.fillRect(-65, -55, 130 * progress, 3);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '800 18px system-ui';
  ctx.fillText(side < 0 ? '← Drift gauche' : 'Drift droite →', 0, -60);
}
