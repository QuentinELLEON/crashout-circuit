/**
 * Déroulement des scénarios guidés côté règles : lancement depuis l'accueil et commandes de l'animateur.
 * Liens : server/scenarios/ScenarioEngine.ts, server/rules/session/tutorialFlow.ts.
 * Fonctions appelées par les méthodes de GameRules (server/rules/GameRules.ts), qui garde l'état et délègue ici.
 */
import type { ScenarioControlMsg, ScenarioMode, Team } from '../../types.js';
import { ScenarioEngine } from '../../scenarios/ScenarioEngine.js';
import { scenarioById, supportsScenarioMode } from '../../scenarios/catalog/index.js';
import type { GameRules } from '../GameRules.js';

const isTeam = (value: unknown): value is Team => value === 'A' || value === 'B';

/** Lance un scénario depuis l'accueil : jamais pendant le tutoriel, l'essai solo ou une partie. */
export function startScenario(rules: GameRules, id: string, mode: ScenarioMode): boolean {
  const def = scenarioById(id), s = rules.state;
  if (!def || !supportsScenarioMode(def, mode) || s.phase !== 'LOBBY' || s.soloTest || s.tutorial || rules.scenario) return false;
  rules.scenario = new ScenarioEngine(rules, def, mode);
  rules.scenario.start();
  return true;
}

/** Applique « Passer », le niveau d'aide, l'observation de l'animateur ou l'arrêt du scénario. */
export function scenarioControl(rules: GameRules, msg: ScenarioControlMsg): void {
  const engine = rules.scenario;
  if (!engine) return;
  if (msg.action === 'stop') { rules.resetToLobby(); return; }
  if (msg.action === 'note') engine.note(msg.text ?? '');
  else if (isTeam(msg.team) && msg.action === 'skip') engine.skip(msg.team);
  else if (isTeam(msg.team) && msg.action === 'aid') engine.setAid(msg.team, Number(msg.level));
}
