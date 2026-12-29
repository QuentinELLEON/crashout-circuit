/** Ordonne l'arrivée sur piste, le commentaire en cabine puis le tableau final. */
import type { RaceViewState } from '../../server/protocol/raceView.js';
import type { Cue } from '../commentary/commentaryLines.js';

const SHOW_FINISH_MS = 1400;
const MIN_CABIN_MS = 8500;
const MAX_CABIN_MS = 14500;

export class FinishSegment {
  private arrivedAt: number | null = null;
  private onAirSince: number | null = null;
  private finished = false;

  begin(at: number): void {
    this.arrivedAt ??= at;
  }

  reset(): void {
    this.arrivedAt = this.onAirSince = null;
    this.finished = false;
  }

  /** Laisse d'abord voir l'arrivée, puis laisse le temps à Clac de finir sa phrase. */
  wantsBooth(now: number, active: boolean): boolean {
    if (this.arrivedAt === null || this.finished || now < this.arrivedAt + SHOW_FINISH_MS) return false;
    if (this.onAirSince === null) return true;
    const elapsed = now - this.onAirSince;
    this.finished = elapsed >= MAX_CABIN_MS || elapsed >= MIN_CABIN_MS && !active;
    return !this.finished;
  }

  /** Donne la parole au duo une fois la cabine effectivement à l'antenne. */
  take(state: RaceViewState, at: number): Cue[] {
    if (this.arrivedAt === null || this.onAirSince !== null) return [];
    this.onAirSince = at;
    const { winner, soloTest: solo, cars, raceDeadline, params } = state;
    const laps = winner === 'A' || winner === 'B' ? cars[winner].lap : undefined;
    const timed = raceDeadline > 0 && this.arrivedAt >= raceDeadline && (laps ?? 0) < params.lapsToWin;
    return [{ kind: 'result', winner, solo, at }, { kind: 'resultAnalysis', winner, solo, laps, timed, at }];
  }
}
