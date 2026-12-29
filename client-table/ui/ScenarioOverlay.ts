/**
 * Affiche un scénario guidé sur la table, un seul poste à la fois : une carte courte devant le joueur à regarder, le reste de
 * la table assombri autour de sa voiture et de son poste, un « Passer › » discret. Les questions restent posées au copilote visé.
 * En mode Évaluation seule la question est visible.
 * Liens : client-shared/scenarioLessons.ts, client-table/ui/TutorialOverlay.ts, client-shared/ui/gestureDemos.ts.
 * Référencé par client-table/renderer/Renderer.ts, client-table/gesture/contactDown.ts.
 */
import type { GameState, Team, Vec2 } from '../../server/types.js';
import { LOGICAL_W, LOGICAL_H, localToWorld, panelOf, worldToLocal, type PanelLayout } from '../../server/layout.js';
import { tablePanels } from '../../server/tableStations.js';
import { scenarioCard, scenarioFocus, scenarioProgress, scenarioQuestion, type ScenarioFocus } from '../../client-shared/scenarioLessons.js';
import { TEAM_COLOR, TEAM_NAME } from '../view.js';
import { drawGestureDemo } from '../../client-shared/ui/gestureDemos.js';
import { TUTORIAL_END_BUTTON, cardAt, wrap } from './TutorialOverlay.js';
import { drawSpotlight } from './scenarioSpotlight.js';
import { driftScenario } from '../../server/protocol/pilotDrift.js';

type Ctx = CanvasRenderingContext2D;
type Rect = { x: number; y: number; w: number; h: number };

/** Touché possible sur le scénario : passer l'étape de l'équipe regardée, répondre à une question ou quitter. */
export type ScenarioButton = { kind: 'skip'; team: Team } | { kind: 'answer'; team: Team; choice: number } | { kind: 'end' };

/** Carte de consigne unique, dans le repère du poste regardé ; le bouton « Passer › » est en haut à droite. */
const FOCUS = { w: 640, h: 176 };
const SKIP: Rect = { x: FOCUS.w / 2 - 104, y: -FOCUS.h / 2 + 10, w: 94, h: 30 };
const POST_SKIP: Rect = { x: -47, y: -15, w: 94, h: 30 };
const QUESTION = { w: 470, h: 176 };
const CHOICE_H = 46;

const hit = (p: Vec2, r: Rect, margin = 0): boolean => p.x >= r.x - margin && p.x <= r.x + r.w + margin && p.y >= r.y - margin && p.y <= r.y + r.h + margin;

/** La démonstration de boost reste sur le téléphone pour libérer la piste aux deux contacts. */
function boostOnTable(state: GameState): boolean {
  const sc = state.scenario, guide = sc?.guide;
  return !!guide && !state.seats[guide.seat].accessible && sc.steps[sc.step] === 'use-boost';
}

/** Place le passage discret d'étape au poste pendant le geste, ailleurs dans la carte de consigne. */
function skipLayout(state: GameState, focus: ScenarioFocus): { at: PanelLayout; box: Rect } {
  return boostOnTable(state) ? { at: panelOf(focus.team, focus.role), box: POST_SKIP }
    : { at: cardAt(focus.team, focus.role), box: SKIP };
}

/** Boutons de réponse d'une question, dans le repère de sa carte. */
function choiceRects(count: number): Rect[] {
  const width = (QUESTION.w - 32 - (count - 1) * 10) / count;
  return Array.from({ length: count }, (_, i) => ({ x: -QUESTION.w / 2 + 16 + i * (width + 10), y: QUESTION.h / 2 - CHOICE_H - 14, w: width, h: CHOICE_H }));
}

/** Centre d'un bouton de réponse de la question de l'équipe, pour les essais automatisés. */
export function scenarioChoiceCenter(team: Team, count: number, choice: number): Vec2 {
  const r = choiceRects(count)[choice];
  return localToWorld(cardAt(team, 'copilot'), r.x + r.w / 2, r.y + r.h / 2);
}

/** Centre du bouton « Passer › » de la carte affichée, pour les essais automatisés. */
export function scenarioSkipCenter(state: GameState, _team?: Team): Vec2 {
  const focus = scenarioFocus(state)!;
  const { at, box } = skipLayout(state, focus);
  return localToWorld(at, box.x + box.w / 2, box.y + box.h / 2);
}

/** Retrouve le bouton de scénario touché sur la table, ou null. */
export function scenarioButtonAt(state: GameState, p: Vec2): ScenarioButton | null {
  const sc = state.scenario;
  if (!sc) return null;
  if (sc.finished) return hit(p, TUTORIAL_END_BUTTON) ? { kind: 'end' } : null;
  if (driftScenario(state)) return null;
  for (const team of ['A', 'B'] as const) {
    const question = scenarioQuestion(state, team, 'table');
    if (!question) continue;
    const local = worldToLocal(cardAt(team, 'copilot'), p.x, p.y);
    const choice = choiceRects(question.choices.length).findIndex(r => hit(local, r, 4));
    if (choice >= 0) return { kind: 'answer', team, choice };
  }
  const focus = scenarioFocus(state);
  if (focus) {
    const { at, box } = skipLayout(state, focus);
    if (hit(worldToLocal(at, p.x, p.y), box, 6)) return { kind: 'skip', team: focus.team };
  }
  return null;
}

/** Signale qu'un contact se situe sur la carte affichée ou sur une question et ne doit pas devenir un geste de jeu. */
export function inScenarioCard(state: GameState, p: Vec2): boolean {
  const sc = state.scenario;
  if (!sc) return false;
  if (sc.finished) return true;
  if (driftScenario(state)) return false;
  const inCard = (at: PanelLayout, w: number, h: number): boolean => { const l = worldToLocal(at, p.x, p.y); return Math.abs(l.x) <= w / 2 && Math.abs(l.y) <= h / 2; };
  if (tablePanels(state).some(panel => scenarioQuestion(state, panel.team, 'table') && panel.role === 'copilot' && inCard(cardAt(panel.team, 'copilot'), QUESTION.w, QUESTION.h))) return true;
  const focus = scenarioFocus(state);
  return !!focus && !boostOnTable(state) && inCard(cardAt(focus.team, focus.role), FOCUS.w, FOCUS.h);
}

/** Pastilles d'avancement de l'étape : une par étape, la courante pleine. */
function drawDots(ctx: Ctx, step: number, total: number, color: string): void {
  const gap = 14, left = -FOCUS.w / 2 + 28;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < step ? color : '#ffffff26';
    ctx.beginPath(); ctx.arc(left + i * gap, FOCUS.h / 2 - 20, i === step - 1 ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

/** Dessine l'unique consigne : qui regarder, quoi faire en une phrase, la démonstration et « Passer › ». */
function drawFocusCard(ctx: Ctx, state: GameState, focus: ScenarioFocus, now: number): void {
  const card = scenarioCard(state, focus.team, focus.role);
  if (!card) return;
  const { at, box } = skipLayout(state, focus), color = TEAM_COLOR[focus.team];
  ctx.save(); ctx.translate(at.cx, at.cy); ctx.rotate(at.rot);
  if (boostOnTable(state)) {
    drawSkip(ctx, box);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#071019f2'; ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-FOCUS.w / 2, -FOCUS.h / 2, FOCUS.w, FOCUS.h, 20); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.font = '800 15px system-ui';
  ctx.fillText(`${TEAM_NAME[focus.team]} · ${focus.role === 'pilot' ? 'PILOTE' : 'COPILOTE'}`.toUpperCase(), -FOCUS.w / 2 + 28, -FOCUS.h / 2 + 32);
  ctx.fillStyle = '#f7fcff'; ctx.font = '700 28px system-ui';
  wrap(ctx, card.text, card.demo ? 390 : 580).slice(0, 3).forEach((line, i) => ctx.fillText(line, -FOCUS.w / 2 + 28, -FOCUS.h / 2 + 74 + i * 33));
  if (card.demo) { ctx.save(); ctx.translate(FOCUS.w / 2 - 135, 14); ctx.scale(.8, .8); drawGestureDemo(ctx, card.demo, now, color, 0); ctx.restore(); }
  drawDots(ctx, card.step, card.total, color);
  drawSkip(ctx, box);
  ctx.restore();
}

/** Dessine le bouton de passage d'étape dans le repère du poste. */
function drawSkip(ctx: Ctx, box: Rect): void {
  ctx.fillStyle = '#ffffff10'; ctx.strokeStyle = '#6f8594'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 8); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#c6d4db'; ctx.font = '600 14px system-ui'; ctx.fillText('Passer ›', box.x + box.w / 2, box.y + 20);
}

/** Assombrit la table sauf autour de la voiture et du poste regardés (courses seulement : en préparation l'écran reste net). */
function spotlightFocus(ctx: Ctx, state: GameState, focus: ScenarioFocus): void {
  if (state.phase !== 'RACE' || (state.scenario?.guide && state.scenario.guide.pausedAt === undefined)) return;
  const car = state.cars[focus.team], { at } = skipLayout(state, focus);
  const station = tablePanels(state).find(panel => panel.team === focus.team && panel.role === focus.role);
  drawSpotlight(ctx, [{ x: car.pos.x, y: car.pos.y, r: 190 }, { x: at.cx, y: at.cy, r: 330 }, ...(station ? [{ x: station.cx, y: station.cy, r: 260 }] : [])]);
}

/** Dessine la carte d'une question posée sur la table, au poste du copilote de l'équipe interrogée. */
function drawQuestion(ctx: Ctx, state: GameState, team: Team): void {
  const question = scenarioQuestion(state, team, 'table');
  if (!question) return;
  const at = cardAt(team, 'copilot'), color = TEAM_COLOR[team];
  ctx.save(); ctx.translate(at.cx, at.cy); ctx.rotate(at.rot);
  ctx.fillStyle = '#08141dfa'; ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-QUESTION.w / 2, -QUESTION.h / 2, QUESTION.w, QUESTION.h, 16); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#f4fbff'; ctx.font = '700 21px system-ui';
  wrap(ctx, question.text, QUESTION.w - 40).slice(0, 2).forEach((line, i) => ctx.fillText(line, -QUESTION.w / 2 + 20, -QUESTION.h / 2 + 38 + i * 26));
  ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
  choiceRects(question.choices.length).forEach((r, i) => {
    ctx.fillStyle = `${color}22`; ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(question.choices[i], r.x + r.w / 2, r.y + 29, r.w - 12);
  });
  ctx.restore();
}

/** Écran de fin : le scénario est terminé, un bouton ramène à l'accueil. */
function drawEnd(ctx: Ctx, title: string): void {
  ctx.save(); ctx.fillStyle = '#06101deb'; ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H); ctx.textAlign = 'center';
  for (const rotation of [0, Math.PI]) {
    ctx.save(); ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2); ctx.rotate(rotation);
    ctx.fillStyle = '#f3fbff'; ctx.font = '800 43px system-ui'; ctx.fillText('SCÉNARIO TERMINÉ', 0, -150);
    ctx.fillStyle = '#b5cbd5'; ctx.font = '24px system-ui'; ctx.fillText(title, 0, -108);
    ctx.fillStyle = '#9fb4c0'; ctx.font = '600 21px system-ui'; ctx.fillText('RETOUR AUX SCÉNARIOS ›', 0, 29);
    ctx.restore();
  }
  const b = TUTORIAL_END_BUTTON;
  ctx.strokeStyle = '#61f4ba'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 16); ctx.stroke();
  ctx.restore();
}

/** Compose la consigne unique, le projecteur et la question du scénario en cours par-dessus l'écran de la phase. */
export function drawScenario(ctx: Ctx, state: GameState, now: number): void {
  const sc = state.scenario;
  if (!sc || state.phase === 'PAUSED') return;
  if (sc.finished) { drawEnd(ctx, scenarioProgress(state)?.title ?? ''); return; }
  if (driftScenario(state)) return;
  const focus = scenarioFocus(state);
  if (focus) { spotlightFocus(ctx, state, focus); drawFocusCard(ctx, state, focus, now); }
  for (const team of ['A', 'B'] as const) drawQuestion(ctx, state, team);
}
