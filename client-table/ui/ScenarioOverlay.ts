/**
 * Affiche un scénario guidé sur la table : cartes de consigne orientées vers chaque poste, progression commune avec repères
 * de couleur, « Passer › », question posée sur la table et bouton de sortie. En mode Évaluation seule la question est visible.
 * Liens : client-shared/scenarioLessons.ts, client-table/ui/TutorialOverlay.ts, client-shared/ui/gestureDemos.ts.
 * Référencé par client-table/renderer/Renderer.ts, client-table/gesture/contactDown.ts.
 */
import type { GameState, Team, Vec2 } from '../../server/types.js';
import { LOGICAL_W, LOGICAL_H, localToWorld, worldToLocal, type PanelLayout } from '../../server/layout.js';
import { isPhoneStation, tablePanels } from '../../server/tableStations.js';
import { scenarioCard, scenarioProgress, scenarioQuestion } from '../../client-shared/scenarioLessons.js';
import { TEAM_COLOR, TEAM_NAME } from '../view.js';
import { drawGestureDemo } from '../../client-shared/ui/gestureDemos.js';
import { CARD, SKIP, TUTORIAL_END_BUTTON, cardAt, sharedSkip, wrap } from './TutorialOverlay.js';

type Ctx = CanvasRenderingContext2D;
type Rect = { x: number; y: number; w: number; h: number };
type Role = 'pilot' | 'copilot';

/** Touché possible sur le scénario : passer l'étape d'une équipe, répondre à une question ou quitter. */
export type ScenarioButton = { kind: 'skip'; team: Team } | { kind: 'answer'; team: Team; choice: number } | { kind: 'end' };

const QUESTION = { w: 470, h: 176 };
const CHOICE_H = 46;

const hit = (p: Vec2, r: Rect, margin = 0): boolean => p.x >= r.x - margin && p.x <= r.x + r.w + margin && p.y >= r.y - margin && p.y <= r.y + r.h + margin;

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

/** Centre du bouton « Passer › » d'une équipe, pour les essais automatisés. */
export function scenarioSkipCenter(state: GameState, team: Team): Vec2 {
  if (isPhoneStation(state, team, 'pilot')) { const r = sharedSkip(team); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
  return localToWorld(cardAt(team, 'pilot'), SKIP.x + SKIP.w / 2, SKIP.y + SKIP.h / 2);
}

/** Retrouve le bouton de scénario touché sur la table, ou null. */
export function scenarioButtonAt(state: GameState, p: Vec2): ScenarioButton | null {
  const sc = state.scenario;
  if (!sc) return null;
  if (sc.finished) return hit(p, TUTORIAL_END_BUTTON) ? { kind: 'end' } : null;
  for (const team of ['A', 'B'] as const) {
    const question = scenarioQuestion(state, team, 'table');
    if (question) {
      const local = worldToLocal(cardAt(team, 'copilot'), p.x, p.y);
      const choice = choiceRects(question.choices.length).findIndex(r => hit(local, r, 4));
      if (choice >= 0) return { kind: 'answer', team, choice };
    }
    if (sc.mode !== 'demo') continue;
    if (isPhoneStation(state, team, 'pilot') ? hit(p, sharedSkip(team)) : hit(worldToLocal(cardAt(team, 'pilot'), p.x, p.y), SKIP, 5)) return { kind: 'skip', team };
  }
  return null;
}

/** Signale qu'un contact se situe sur une carte de scénario et ne doit pas devenir un geste de jeu. */
export function inScenarioCard(state: GameState, p: Vec2): boolean {
  const sc = state.scenario;
  if (!sc) return false;
  if (sc.finished) return true;
  if (sc.mode !== 'demo' && !sc.question) return false;
  return tablePanels(state).some(panel => {
    const l = worldToLocal(cardAt(panel.team, panel.role), p.x, p.y);
    const asked = panel.role === 'copilot' && scenarioQuestion(state, panel.team, 'table');
    const w = asked ? QUESTION.w : CARD.w, h = asked ? QUESTION.h : CARD.h;
    return (sc.mode === 'demo' || asked) && Math.abs(l.x) <= w / 2 && Math.abs(l.y) <= h / 2;
  });
}

/** Dessine la consigne d'un poste avec sa démonstration animée. */
function drawCard(ctx: Ctx, state: GameState, team: Team, role: Role, now: number): void {
  const card = scenarioCard(state, team, role);
  if (!card) return;
  const at: PanelLayout = cardAt(team, role), color = TEAM_COLOR[team];
  ctx.save(); ctx.translate(at.cx, at.cy); ctx.rotate(at.rot);
  ctx.fillStyle = '#08141df5'; ctx.strokeStyle = `${color}aa`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.font = '700 15px system-ui';
  ctx.fillText(`${TEAM_NAME[team]} · ${role === 'pilot' ? 'PILOTE' : 'COPILOTE'}`, -177, -47);
  ctx.fillStyle = '#ffffff18'; ctx.fillRect(-177, -35, 354, 3);
  ctx.fillStyle = color; ctx.fillRect(-177, -35, 354 * Math.min(1, (card.step - 1) / card.total), 3);
  ctx.fillStyle = '#f4fbff'; ctx.font = '600 19px system-ui';
  wrap(ctx, card.text, 230).slice(0, 3).forEach((line, i) => ctx.fillText(line, -177, -9 + i * 22));
  if (card.hint) { ctx.fillStyle = '#b4c9d2'; ctx.font = '13px system-ui'; ctx.fillText(card.hint, -177, 59, 250); }
  if (card.demo) { ctx.save(); ctx.translate(131, 4); ctx.scale(.8, .8); drawGestureDemo(ctx, card.demo, now, color, 0); ctx.restore(); }
  if (role === 'pilot') {
    ctx.fillStyle = '#ffffff0c'; ctx.strokeStyle = '#728995'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(SKIP.x, SKIP.y, SKIP.w, SKIP.h, 7); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#c6d4db'; ctx.font = '13px system-ui'; ctx.fillText('Passer ›', SKIP.x + SKIP.w / 2, SKIP.y + 19);
  } else { ctx.textAlign = 'right'; ctx.fillStyle = '#8fa9b5'; ctx.font = '12px system-ui'; ctx.fillText(`${card.step}/${card.total}`, 176, -47); }
  ctx.restore();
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

/** Plaque commune de progression : titre, étape et un repère de couleur par équipe, lisible des deux côtés. */
function drawProgress(ctx: Ctx, state: GameState): void {
  const progress = scenarioProgress(state);
  if (!progress || progress.finished) return;
  for (const [y, rotation] of [[440, Math.PI], [640, 0]] as const) {
    ctx.save(); ctx.translate(LOGICAL_W / 2, y); ctx.rotate(rotation);
    ctx.fillStyle = '#08141dee'; ctx.strokeStyle = '#4d6577'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-250, -26, 500, 52, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8f3f8'; ctx.font = '700 17px system-ui'; ctx.fillText(progress.title, -234, -3, 330);
    ctx.fillStyle = '#9fb4c0'; ctx.font = '13px system-ui'; ctx.fillText(`Étape ${progress.step}/${progress.total}`, -234, 17);
    (['A', 'B'] as const).forEach((team, i) => {
      const x = 150 + i * 56, mark = progress.teams[team], color = TEAM_COLOR[team];
      ctx.lineWidth = 4; ctx.strokeStyle = `${color}44`; ctx.beginPath(); ctx.arc(x, 0, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, 0, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.02, mark.ratio)); ctx.stroke();
      if (mark.done) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, 0, 8, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.restore();
  }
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

/** Compose les cartes, la progression et la question du scénario en cours par-dessus l'écran de la phase. */
export function drawScenario(ctx: Ctx, state: GameState, now: number): void {
  const sc = state.scenario;
  if (!sc || state.phase === 'PAUSED') return;
  if (sc.finished) { drawEnd(ctx, scenarioProgress(state)?.title ?? ''); return; }
  if (sc.mode === 'demo') {
    for (const team of ['A', 'B'] as const) {
      for (const role of ['pilot', 'copilot'] as const) if (!isPhoneStation(state, team, role) && !scenarioQuestion(state, team, 'table')) drawCard(ctx, state, team, role, now);
      if (isPhoneStation(state, team, 'pilot')) drawSharedSkip(ctx, team);
    }
    drawProgress(ctx, state);
  }
  for (const team of ['A', 'B'] as const) drawQuestion(ctx, state, team);
}

/** Bouton « Passer › » commun quand le pilote joue sur téléphone et n'a plus de carte sur la table. */
function drawSharedSkip(ctx: Ctx, team: Team): void {
  const { x, y, w, h } = sharedSkip(team);
  ctx.save(); ctx.fillStyle = '#08141dee'; ctx.strokeStyle = TEAM_COLOR[team];
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = '600 15px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(`Passer ${TEAM_NAME[team].toLowerCase()}`, x + w / 2, y + 29);
  ctx.restore();
}
