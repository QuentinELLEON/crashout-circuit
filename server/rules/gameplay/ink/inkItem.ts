/**
 * Bonus « tache d'encre » : le copilote le déclenche d'un appui sur POWER, la tache couvre l'écran ou les commandes du pilote adverse.
 * Liens : server/rules/gameplay/armedItems.ts (POWER), server/PhysicsLoop.ts (maniabilité réduite), client-shared/inkStain.ts (rendu).
 * Pas de geste ni de réservation de la table : l'effet part immédiatement, comme un bonus du public.
 */
import { config } from '../../../config.js';
import type { Team } from '../../../types.js';
import type { GameRules } from '../../GameRules.js';

/** Désigne l'équipe dont le pilote reçoit la tache. */
export function inkTarget(team: Team): Team {
  return team === 'A' ? 'B' : 'A';
}

/**
 * Consomme l'encre du copilote et éclabousse le pilote adverse ; une nouvelle tache sur un pilote déjà taché relance la durée sans l'allonger au-delà.
 * Renvoie vrai quand l'encre est partie.
 */
export function useInk(rules: GameRules, team: Team): boolean {
  const owner = rules.state.cars[team];
  if (owner.heldItem !== 'ink') return false;
  const victim = rules.state.cars[inkTarget(team)];
  const now = rules.now;
  owner.heldItem = null;
  owner.itemArmed = false;
  owner.itemArmExpiry = 0;
  victim.inkUntil = now + config.inkS * 1000;
  rules.host.feedback('itemUsed', owner.pos.x, owner.pos.y, team, 'ink');
  rules.host.feedback('inkSplat', victim.pos.x, victim.pos.y, victim.team);
  return true;
}
