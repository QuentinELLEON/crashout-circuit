/**
 * Places de l'équipe ordinateur (mode VS CPU) : qui est l'IA et quelles places lui appartiennent.
 * Liens : server/modes/cpu/vsCpuFlow.ts (lancement), server/net/GameServer.ts et tableCommands.ts (refus des humains), client-table/setup (fiches).
 * Module léger, sans logique de jeu : la table du navigateur l'importe aussi.
 */
import type { GameState, SeatId, Team } from '../../types.js';

/** Nom affiché sur les places de l'équipe ordinateur. */
export const CPU_NAME = 'IA';

/** Les deux places d'une équipe. */
export const seatsOf = (team: Team): [SeatId, SeatId] => [`${team}-pilot`, `${team}-copilot`];

/** Équipe jouée par l'ordinateur, ou `null` hors du mode VS CPU. */
export const cpuTeamOf = (state: Pick<GameState, 'vsCpu'>): Team | null => state.vsCpu?.team ?? null;

/** Indique si une place appartient à l'équipe ordinateur : aucun appareil humain ne peut la tenir. */
export function isCpuSeat(state: Pick<GameState, 'vsCpu'>, seat: SeatId): boolean {
  return state.vsCpu !== null && seat.startsWith(`${state.vsCpu.team}-`);
}
