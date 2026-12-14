/**
 * Panneau de scénario d'un téléphone de joueur : consigne du rôle, démonstration animée (copilote), alerte prioritaire unique
 * et question posée sur le téléphone. En mode Évaluation seuls l'alerte et la question restent visibles.
 * Liens : client-shared/scenarioLessons.ts, client-shared/priorityAlert.ts, client-shared/ui/gestureDemos.ts.
 * Référencé par client-phone/pilot/PilotScreen.ts, client-phone/copilot/CopilotScreen.ts.
 */
import type { GameState, Team } from '../../server/types.js';
import type { Role } from '../../server/layout.js';
import { isScenarioFocus, scenarioCard, scenarioQuestion } from '../../client-shared/scenarioLessons.js';
import { playerTeam } from '../../client-shared/seatLabels.js';
import { priorityAlert } from '../../client-shared/priorityAlert.js';
import { drawGestureDemo } from '../../client-shared/ui/gestureDemos.js';
import { STATION_TEAM_COLOR } from '../../client-shared/ui/stationControls.js';
import { actionButton } from './press.js';

const CANVAS = { w: 190, h: 110 };

/** Construit un élément avec sa classe et son rôle d'annonce pour les lecteurs d'écran. */
function node<T extends keyof HTMLElementTagNameMap>(tag: T, className: string, status = false): HTMLElementTagNameMap[T] {
  const element = document.createElement(tag);
  element.className = className;
  if (status) element.setAttribute('role', 'status');
  return element;
}

export class ScenarioPanel {
  readonly root = node('section', 'scenario-panel');
  private readonly title = node('p', 'scenario-title');
  private readonly text = node('p', 'scenario-text', true);
  private readonly hint = node('p', 'scenario-hint');
  private readonly alert = node('p', 'scenario-alert', true);
  private readonly question = node('div', 'scenario-question');
  private readonly canvas = node('canvas', 'scenario-demo');
  private readonly ctx = this.canvas.getContext('2d');
  private demo: string | undefined;
  private questionId = '';
  private frame = 0;
  private color = '#00e5ff';

  constructor(private readonly team: Team, private readonly role: Role, private readonly send: (message: { type: string } & Record<string, unknown>) => void) {
    this.canvas.width = CANVAS.w;
    this.canvas.height = CANVAS.h;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.root.hidden = true;
    this.root.append(this.title, this.text, this.hint, this.canvas, this.alert, this.question);
  }

  /** Actualise la consigne, l'alerte et la question ; renvoie vrai quand le panneau montre quelque chose. */
  update(state: GameState): boolean {
    const visible = this.show(state);
    this.root.hidden = !visible;
    return visible;
  }

  /** Arrête l'animation de démonstration en quittant le poste. */
  close(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Renseigne chaque zone du panneau selon l'état du scénario. */
  private show(state: GameState): boolean {
    if (!state.scenario) { this.close(); return false; }
    this.color = STATION_TEAM_COLOR[this.team];
    // Un seul poste est à regarder : les autres téléphones se taisent et renvoient vers la table.
    const mine = isScenarioFocus(state, this.team, this.role), card = scenarioCard(state, this.team, this.role);
    const compact = this.role === 'pilot';
    const guide = state.scenario.guide;
    const step = state.scenario.steps[state.scenario.step];
    const isGuidedPilot = compact && guide && this.team === playerTeam(guide.seat)
      && (step === 'repair' || step?.startsWith('collect-'));
    this.set(this.title, card && mine ? `Étape ${card.step}/${card.total}` : '');
    this.set(this.text, card ? (mine || isGuidedPilot ? card.text : 'Regardez la table.') : '');
    this.set(this.hint, card && mine && !compact ? card.hint ?? '' : '');
    this.set(this.alert, priorityAlert(state, this.team, this.role)?.text ?? '');
    this.showDemo(compact || !mine ? undefined : card?.demo);
    this.showQuestion(state);
    return !!(card || this.alert.textContent || this.question.childElementCount);
  }

  /** Écrit un texte seulement s'il change, pour ne pas relancer les annonces vocales. */
  private set(element: HTMLElement, value: string): void {
    if (element.textContent !== value) element.textContent = value;
  }

  /** Affiche la démonstration animée demandée, ou cache le dessin. */
  private showDemo(demo: string | undefined): void {
    this.canvas.hidden = !demo;
    this.demo = demo;
    if (demo && !this.frame && this.ctx) this.frame = requestAnimationFrame(this.animate);
    if (!demo) this.close();
  }

  /** Dessine une image de la démonstration, tant que le panneau la montre. */
  private animate = (): void => {
    const ctx = this.ctx;
    if (!ctx || !this.demo) { this.frame = 0; return; }
    ctx.clearRect(0, 0, CANVAS.w, CANVAS.h);
    ctx.save();
    ctx.translate(CANVAS.w / 2, CANVAS.h / 2);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    drawGestureDemo(ctx, this.demo as Parameters<typeof drawGestureDemo>[1], reduced ? 0 : performance.now(), this.color, 0);
    ctx.restore();
    this.frame = requestAnimationFrame(this.animate);
  };

  /** Montre la question de l'étape quand elle est posée à cette équipe sur le téléphone. */
  private showQuestion(state: GameState): void {
    const question = scenarioQuestion(state, this.team, 'phone');
    if ((question?.id ?? '') === this.questionId) return;
    this.questionId = question?.id ?? '';
    this.question.replaceChildren();
    if (!question) return;
    const label = node('p', 'scenario-question-text', true);
    label.textContent = question.text;
    this.question.append(label, ...question.choices.map((choice, index) =>
      actionButton(choice, () => this.send({ type: 'ScenarioAnswer', team: this.team, choice: index }))));
  }
}
