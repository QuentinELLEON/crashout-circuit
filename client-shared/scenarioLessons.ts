/**
 * Consignes des scénarios guidés partagées entre la table, les téléphones et /admin : texte par rôle et par équipe,
 * démonstration, progression commune et question de l'étape. Généralise client-shared/tutorialLessons.ts.
 * Liens : server/scenarios/catalog/index.ts, server/protocol/gameState.ts (ScenarioState), client-shared/seatLabels.ts.
 * Référencé par client-table/ui/ScenarioOverlay.ts, client-phone/pilot/PilotScreen.ts, client-phone/copilot/CopilotScreen.ts, client-admin/main.ts.
 */
import type { GameState, ScenarioQuestion, SeatId, Team } from '../server/types.js';
import type { Role } from '../server/layout.js';
import { scenarioById } from '../server/scenarios/catalog/index.js';
import type { ScenarioDefinition, ScenarioDemo, ScenarioStep } from '../server/scenarios/scenarioTypes.js';
import { playerTeam, TEAM_LABEL } from './seatLabels.js';
import { driftScenario } from '../server/protocol/pilotDrift.js';

/** Consigne affichée à un poste : titre de l'étape, texte, complément et démonstration. */
export interface ScenarioCard {
  scenario: string;
  title: string;
  step: number;
  total: number;
  text: string;
  hint?: string;
  demo?: ScenarioDemo;
}

/** Progression commune lue sur la table : rien de privé, seulement l'étape et l'avancement de chaque équipe. */
export interface ScenarioProgress {
  title: string;
  step: number;
  total: number;
  finished: boolean;
  teams: Record<Team, { done: boolean; ratio: number }>;
}

const other = (team: Team): Team => (team === 'A' ? 'B' : 'A');

/** Remplace `{team}` et `{other}` par les noms de couleur en minuscules. */
function fill(text: string, team: Team): string {
  return text.replace(/\{team\}/g, TEAM_LABEL[team].toLowerCase()).replace(/\{other\}/g, TEAM_LABEL[other(team)].toLowerCase());
}

/** Retrouve la définition du scénario en cours, ou undefined hors scénario. */
export function scenarioDefinition(state: GameState): ScenarioDefinition | undefined {
  return state.scenario ? scenarioById(state.scenario.id) : undefined;
}

/** Étape courante du scénario, ou undefined une fois le scénario terminé. */
export function currentScenarioStep(state: GameState): ScenarioStep | undefined {
  const sc = state.scenario;
  return sc && !sc.finished ? scenarioDefinition(state)?.steps[sc.step] : undefined;
}

/** Consigne du poste ; absente en mode Évaluation, où l'animateur lit la consigne et où rien n'est affiché aux participants. */
export function scenarioCard(state: GameState, team: Team, role: Role): ScenarioCard | null {
  const sc = state.scenario, def = scenarioDefinition(state);
  if (!sc || !def || sc.mode !== 'demo') return null;
  const base = { scenario: def.id, step: Math.min(sc.step + 1, def.steps.length), total: def.steps.length };
  const step = currentScenarioStep(state);
  if (!step) return { ...base, title: def.title, text: driftScenario(state) ? 'Essai réussi. Reviens aux scénarios depuis la table.' : 'Scénario terminé.' };
  if (sc.guide && !sc.guide.ready) return null;
  if (sc.validated && driftScenario(state) && step.stage === 'race' && team === 'A' && role === 'pilot') return null;
  if (sc.validated) return { ...base, title: step.title, text: 'Étape validée.', hint: 'La consigne suivante arrive dans un instant.' };
  if (sc.teams[team].done) {
    return { ...base, title: step.title, text: 'Votre équipe a terminé cette étape.', hint: 'En attente de l’autre équipe.' };
  }
  const own = step.byTeam?.[team];
  const hint = own?.hint ?? step.text.hint;
  return { ...base, title: step.title, text: fill(own?.[role] ?? step.text[role], team), ...(hint ? { hint: fill(hint, team) } : {}), ...(step.demo ? { demo: step.demo } : {}) };
}

/** Le seul poste que tout le monde doit regarder à cet instant : une équipe, un rôle. */
export interface ScenarioFocus { team: Team; role: Role }

/**
 * Désigne le poste à regarder pendant une étape de démonstration : l'équipe qui a encore quelque chose à faire (l'équipe visée
 * par l'attente, sinon par l'acteur simulé, sinon cyan) et le rôle du premier acteur simulé, ou le pilote à défaut.
 * Une seule interaction à la fois : quand cette équipe a fini, le regard passe à l'autre.
 * Une étape validée, en pause avant la suivante, garde le poste qu'elle désignait au départ : la carte reste en place.
 */
export function scenarioFocus(state: GameState): ScenarioFocus | null {
  const sc = state.scenario, step = currentScenarioStep(state);
  if (!sc || !step || sc.mode !== 'demo') return null;
  if (sc.guide) return sc.guide.ready ? { team: playerTeam(sc.guide.seat), role: 'copilot' } : null;
  const waiting = (['A', 'B'] as const).filter(team => sc.validated || !sc.teams[team].done);
  if (!waiting.length) return null;
  const lead = (step.focusTeam && waiting.includes(step.focusTeam) ? step.focusTeam : undefined)
    ?? step.needs.find(need => need.team && waiting.includes(need.team))?.team
    ?? step.actors?.find(cue => cue.team && waiting.includes(cue.team))?.team;
  const team = lead ?? waiting[0];
  const cue = step.actors?.find(candidate => candidate.who !== 'system' && (!candidate.team || candidate.team === team));
  return { team, role: cue && cue.who !== 'system' ? cue.who : 'pilot' };
}

/** Vrai quand le poste est celui que tout le monde doit regarder (ou quand aucun poste n'est désigné). */
export function isScenarioFocus(state: GameState, team: Team, role: Role): boolean {
  const focus = scenarioFocus(state);
  return !focus || (focus.team === team && focus.role === role);
}

/** Avancement partagé des deux équipes pour l'étape courante. */
export function scenarioProgress(state: GameState): ScenarioProgress | null {
  const sc = state.scenario, def = scenarioDefinition(state);
  if (!sc || !def) return null;
  const step = currentScenarioStep(state);
  const ratio = (team: Team): number => {
    if (!step || sc.finished) return 1;
    const needs = step.needs.filter(need => !need.team || need.team === team);
    if (!needs.length) return sc.teams[team].done ? 1 : 0;
    const got = needs.reduce((sum, need) => sum + Math.min(1, sc.teams[team].progress[step.needs.indexOf(need)] / (need.count ?? 1)), 0);
    return got / needs.length;
  };
  return { title: def.title, step: Math.min(sc.step + 1, def.steps.length), total: def.steps.length, finished: sc.finished,
    teams: { A: { done: sc.finished || sc.teams.A.done, ratio: ratio('A') }, B: { done: sc.finished || sc.teams.B.done, ratio: ratio('B') } } };
}

/** Question posée à l'équipe sur l'appareil demandé, ou null. */
export function scenarioQuestion(state: GameState, team: Team, device: 'table' | 'phone'): ScenarioQuestion | null {
  const question = state.scenario?.question;
  return question && question.team === team && question.device === device ? question : null;
}

/** Message ciblé (« bonus volé ») déposé sur ce poste, ou chaîne vide. */
export const scenarioNotice = (state: GameState, seat: SeatId): string => state.scenario?.notice[seat] ?? '';
