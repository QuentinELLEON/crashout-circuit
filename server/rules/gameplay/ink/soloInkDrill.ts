/**
 * Essai du bonus encre en solo : un adversaire fictif éclabousse régulièrement l'unique pilote pour tester la tache et la maniabilité.
 * Liens : server/rules/gameplay/ink/inkItem.ts, server/rules/gameplay/effectsExpiry.ts (appelant), scripts/start-local.mjs (--solo).
 * Réservé au serveur d'essai (CRASHOUT_SOLO_TEST=1 avec CRASHOUT_DEV_TOOLS=1) : aucune règle de course normale n'en dépend.
 */
import { config } from '../../../config.js';
import type { GameRules } from '../../GameRules.js';

/** Délai sans encre entre deux taches de l'essai, y compris avant la première après le départ. */
export const SOLO_INK_PAUSE_S = 5;

/** Éclabousse la voiture cyan quand la pause entre deux taches est écoulée. */
export function soloInkDrill(rules: GameRules, now: number): void {
  const state = rules.state;
  if (!state.soloTest || !state.developerTools || state.tutorial || state.scenario || now < state.sessionStartAt) return;
  const car = state.cars.A;
  if (car.disabled || now < Math.max(car.inkUntil, state.sessionStartAt) + SOLO_INK_PAUSE_S * 1000) return;
  car.inkUntil = now + config.inkS * 1000;
  rules.host.feedback('inkSplat', car.pos.x, car.pos.y, car.team);
}
