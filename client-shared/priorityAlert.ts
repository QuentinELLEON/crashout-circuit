/**
 * Alerte prioritaire unique d'un téléphone pendant un scénario : parmi les alertes possibles (panne, bonus volé, pierre,
 * partenaire déconnecté, pause) une seule est montrée, la plus urgente, pour ne pas surcharger le pilote ou le copilote (N4).
 * Liens : client-shared/scenarioLessons.ts, client-phone/pilot/PilotScreen.ts, client-phone/copilot/CopilotScreen.ts.
 */
import type { GameState, SeatId, Team } from '../server/types.js';
import type { Role } from '../server/layout.js';
import { scenarioNotice } from './scenarioLessons.js';

/** Identifiants d'alerte, du plus au moins urgent. */
export type AlertId = 'car-disabled' | 'item-stolen' | 'stone' | 'partner-offline' | 'paused';

/** Alerte affichée : identifiant (pour les tests et le journal) et texte court. */
export interface PriorityAlert { id: AlertId; text: string }

/** Rayon autour de la voiture sous lequel une pierre adverse est une menace immédiate. */
const STONE_THREAT_PX = 150;

/** Renvoie l'unique alerte à afficher à ce poste, ou null quand il n'y a rien d'urgent. */
export function priorityAlert(state: GameState, team: Team, role: Role): PriorityAlert | null {
  const car = state.cars[team];
  if (state.phase === 'RACE' && car.disabled) {
    return { id: 'car-disabled', text: role === 'pilot' ? 'Voiture en panne : réparez avec votre copilote.' : 'Voiture en panne : maintenez Réparer avec votre pilote.' };
  }
  const seat: SeatId = `${team}-${role}`;
  const notice = scenarioNotice(state, seat);
  if (notice) return { id: 'item-stolen', text: notice };
  const threat = state.stones.some(stone => stone.team !== team && Math.hypot(stone.target.x - car.pos.x, stone.target.y - car.pos.y) < STONE_THREAT_PX);
  if (threat) return { id: 'stone', text: 'Pierre en approche : écartez-vous.' };
  const partner: SeatId = `${team}-${role === 'pilot' ? 'copilot' : 'pilot'}`;
  if (state.seats[partner].taken && !state.seats[partner].connected) return { id: 'partner-offline', text: 'Votre coéquipier est déconnecté.' };
  if (state.phase === 'PAUSED') return { id: 'paused', text: 'Course en pause sur la table.' };
  return null;
}
