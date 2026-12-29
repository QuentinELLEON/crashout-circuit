/** Conditions communes à l’affichage du drift sur la table et à son déclenchement côté serveur. */
import type { GameState, Team } from '../../../types.js';
import { DRIFT_MIN_SPEED, driftPractice } from '../../../protocol/pilotDrift.js';
import { armedPickup } from '../../armedPickup.js';

/** Vérifie le poste, la vitesse, le délai de reprise et la priorité des gestes partagés. */
export function driftAvailable(state: GameState, team: Team, now: number): boolean {
  if (state.phase !== 'RACE' || now < state.sessionStartAt || !state.track || state.tutorial
    || (state.scenario && (!driftPractice(state) || team !== 'A'))
    || state.soloTest || state.tangiblePlacement || armedPickup(state)) return false;
  const car = state.cars[team], seat = `${team}-pilot` as const;
  return state.seats?.[seat]?.connected === true && state.seatDevices?.[seat] !== 'wiimote'
    && !car.disabled && car.respawnUntil <= now && car.stunUntil <= now && car.slowUntil <= now
    && car.speed >= DRIFT_MIN_SPEED && (car.driftReadyAt ?? 0) <= now;
}
