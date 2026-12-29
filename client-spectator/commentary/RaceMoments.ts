/** Transforme les images du direct en faits de course stables et horodatés. */
import type { RaceIncident, RaceViewState } from '../../server/protocol/raceView.js';
import type { Team } from '../../server/types.js';
import type { Cue } from './commentaryLines.js';
import { raceProgress } from './raceOrder.js';

type Frame = { state: RaceViewState; t: number };
const TEAMS = ['A', 'B'] as const;
const LEAD_CONFIRM_MS = 750;

export class RaceMoments {
  private last: Frame | null = null;
  private leader: Team | null = null;
  private candidate: { team: Team; since: number } | null = null;
  private duelSince: number | null = null;
  private duelAnnounced = false;

  reset(): void {
    this.last = null;
    this.clearOrder();
  }

  /** Ne rejoue aucun fait passé à l'arrivée, à la reconnexion ou après une image obsolète. */
  observe(state: RaceViewState, t: number): Cue[] {
    const previous = this.last;
    if (previous && t <= previous.t) return [];
    this.last = { state, t };
    if (state.scenarioBanner) { this.clearOrder(); return []; }
    if (state.phase === 'READY' && previous?.state.phase !== 'READY') return [{ kind: 'ready', at: t }];
    if (!previous || previous.state.scenarioBanner) return [];
    if (state.phase === 'RESULT' && ['RACE', 'PAUSED'].includes(previous.state.phase)) {
      return [{ kind: 'result', at: t, winner: state.winner, solo: state.soloTest }];
    }
    if (state.phase !== 'RACE' || t < state.sessionStartAt) { this.clearOrder(); return []; }
    if (previous.state.phase === 'PAUSED') return [{ kind: 'resume', at: t }];
    if (t - state.sessionStartAt < 1200 && (previous.t < state.sessionStartAt || previous.state.phase !== 'RACE')) {
      return [{ kind: 'start', at: t }];
    }
    if (previous.state.phase !== 'RACE' || previous.state.sessionStartAt !== state.sessionStartAt) {
      this.clearOrder();
      return [];
    }
    return [...this.changes(previous, state, t), ...this.order(state, t)];
  }

  /** Accepte les incidents publics de la manche en cours, y compris entre deux images. */
  incident({ kind, team, t }: RaceIncident): Cue | undefined {
    const frame = this.last, state = frame?.state;
    if (!frame || !state || state.scenarioBanner || state.phase !== 'RACE' || t < state.sessionStartAt
      || t + 2000 < frame.t || (state.soloTest && team === 'B')) return;
    return { kind, team, at: t };
  }

  /** Identifie une relance, une remise en piste ou le franchissement vers le dernier tour. */
  private changes(before: Frame, state: RaceViewState, t: number): Cue[] {
    const events: Cue[] = [];
    for (const team of state.soloTest ? ['A'] as const : TEAMS) {
      const car = state.cars[team], was = before.state.cars[team];
      if (car.disabled) continue;
      if (car.boostUntil > t && car.boostUntil > was.boostUntil) events.push({ kind: 'boost', at: t, team });
      if (car.respawnUntil <= t && (was.disabled || was.respawnUntil > before.t)) events.push({ kind: 'repair', at: t, team });
      if (car.lap !== was.lap && car.lap === state.params.lapsToWin - 1) events.push({ kind: 'lastLap', at: t, team });
    }
    return events;
  }

  /** Diffère les inversions près d'un secteur et désamorce le duel pendant une panne. */
  private order(state: RaceViewState, t: number): Cue[] {
    const { A, B } = state.cars;
    if (state.soloTest || !state.track || A.disabled || B.disabled || A.respawnUntil > t || B.respawnUntil > t) {
      this.clearOrder();
      return [];
    }
    const a = raceProgress(A, state.track), b = raceProgress(B, state.track);
    if (a === undefined || b === undefined) { this.clearOrder(); return []; }
    const gap = a - b;
    const pass = this.confirmLeader(gap, t);
    if (pass) return [pass];
    if (Math.abs(gap) > .25 || Math.min(A.speed, B.speed) < 70 || t - state.sessionStartAt < 8000) {
      this.duelSince = null;
      this.duelAnnounced = false;
      return [];
    }
    this.duelSince ??= t;
    if (this.duelAnnounced || t - this.duelSince < 1600) return [];
    this.duelAnnounced = true;
    return [{ kind: 'duel', at: t }];
  }

  /** Publie un changement seulement entre deux leaders confirmés. */
  private confirmLeader(gap: number, t: number): Cue | undefined {
    const team = gap > .1 ? 'A' : gap < -.1 ? 'B' : null;
    if (!team || team === this.leader) { this.candidate = null; return; }
    if (this.candidate?.team !== team) this.candidate = { team, since: t };
    if (t - this.candidate.since < LEAD_CONFIRM_MS) return;
    const changed = this.leader !== null;
    this.leader = team;
    this.candidate = null;
    if (changed) return { kind: 'overtake', at: t, team };
  }

  private clearOrder(): void {
    this.leader = null;
    this.candidate = null;
    this.duelSince = null;
    this.duelAnnounced = false;
  }
}
