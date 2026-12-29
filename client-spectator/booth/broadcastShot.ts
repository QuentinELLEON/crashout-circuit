/** Plans autorisés pour la cabine selon la phase et la priorité du direct. */
import type { RaceViewState } from '../../server/protocol/raceView.js';

export type BoothMode = 'off' | 'corner' | 'full' | 'auto';
export type BoothShot = 'hidden' | 'corner' | 'full';

/** Préserve les feux et le ralenti, même si la cabine est le plan demandé. */
export function boothShot(mode: BoothMode, state: RaceViewState | null, now: number,
  active: boolean, blocked: boolean): BoothShot {
  if (mode === 'off' || blocked || !state?.track || state.scenarioBanner) return 'hidden';
  if (!['READY', 'RACE', 'PAUSED', 'RESULT'].includes(state.phase)) return 'hidden';
  if (state.phase === 'RACE' && (!state.sessionStartAt || now < state.sessionStartAt + 650)) return 'hidden';
  if (mode !== 'auto') return mode;
  if (state.phase === 'READY' || state.phase === 'PAUSED') return 'full';
  return active ? 'corner' : 'hidden';
}
