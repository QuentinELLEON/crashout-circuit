/** Choisit le cadre de piste et transporte les images d'un replay jusqu'à la régie. */
import type { RaceIncident, RaceViewState } from '../../server/protocol/raceView.js';
import type { Team } from '../../server/types.js';
import type { CameraMode as SceneMode, CameraShot } from '../../client-shared/race3d/cameras.js';
import type { CarPose } from '../../client-shared/raceMap/objects2d.js';
import type { CameraMode } from '../spectatorState.js';
import type { FreeCamera } from './FreeCamera.js';
import type { ViewportSize } from './SpectatorCamera.js';
import { IncidentDirector } from './IncidentDirector.js';
import type { Shot } from './ShotTransition.js';
import { TravellingCamera } from './TravellingCamera.js';
import { VictoryOrbit } from './VictoryOrbit.js';

type Poses = Record<Team, CarPose>;
type ViewRequest = {
  mode: CameraMode; team: Team; screen?: string; free: FreeCamera;
  vp: ViewportSize; now: number; time: number; hold: boolean; reduced: boolean; interactive: boolean; sceneFailed: boolean;
};
export type RacePicture = Shot & {
  camera: CameraShot | SceneMode | null; state: RaceViewState; poses: Poses; team: Team;
  now: number; map: ReturnType<VictoryOrbit['map']> | null; replay?: { angle: number; team: Team };
};
const modes = { pov: 'cockpit', tps: 'chase', overview: 'overview' } as const;

export function usesIncidentReplay(mode: CameraMode): boolean {
  return mode === 'travelling' || mode === 'director';
}

export class RaceProgram {
  private readonly director = new IncidentDirector();
  private readonly travelling = new TravellingCamera();
  private victory: { orbit: VictoryOrbit; since: number } | null = null;
  private lastPhase: RaceViewState['phase'] | null = null;

  record(state: RaceViewState, at: number): void {
    if (this.lastPhase !== state.phase) {
      if (state.phase !== 'RACE' || this.lastPhase === 'PAUSED') this.director.clearClips();
      if (state.phase !== 'RESULT') this.victory = null;
    }
    this.lastPhase = state.phase;
    this.director.record(state, at);
  }

  incident(event: RaceIncident, state: RaceViewState): void {
    this.director.incident(event, state);
  }

  reset(team?: Team): void {
    this.director.clearClips();
    this.travelling.reset(team);
  }

  /** Les plans historiques restent distincts du cadrage direct qui précède le ralenti. */
  frame(state: RaceViewState, poses: Poses, view: ViewRequest): RacePicture {
    const { mode, now, time, team, reduced, sceneFailed } = view;
    const base = { state, poses, team, now, map: null };
    if (state.phase === 'RESULT' && state.track) {
      this.victory ??= { orbit: new VictoryOrbit(state.track), since: time };
      const { orbit, since } = this.victory, elapsed = reduced ? 0 : time - since;
      return { ...base, key: 'finish', source: 'finish', camera: orbit.shot(view.vp, elapsed), map: orbit.map(view.vp, elapsed) };
    }
    if (view.screen === 'countdown' || view.screen === 'ready') {
      return { ...base, key: 'grid', source: 'live', camera: view.interactive ? 'overview' : this.liveShot(state, poses, view) };
    }
    if (!sceneFailed && usesIncidentReplay(mode) && state.phase === 'RACE' && now >= state.sessionStartAt) {
      const clip = this.director.view(state, poses, now, time, view.hold && !reduced);
      if (clip) {
        const { angle, incident } = clip;
        return { ...base, key: `${incident.t}:${incident.team}:${incident.kind}:${angle}`, source: angle ? 'replay' : 'live',
          camera: clip.shot, state: clip.state, poses: clip.poses, now: clip.now, team: incident.team,
          replay: angle ? { angle, team: incident.team } : undefined };
      }
    }
    const camera = this.liveShot(state, poses, view);
    const key = state.phase === 'PAUSED' ? 'paused' : usesIncidentReplay(mode) ? 'road:' + this.travelling.focusedTeam : mode + ':' + team;
    return { ...base, camera, key, source: 'live' };
  }

  private liveShot(state: RaceViewState, poses: Poses, view: ViewRequest): RacePicture['camera'] {
    const { mode, free, time, now, sceneFailed } = view;
    if (mode === 'plan' || sceneFailed || !state.track) return null;
    if (mode === 'free') return free.shot();
    if (mode === 'pov' || mode === 'tps' || mode === 'overview') return modes[mode];
    const cars = { A: { ...poses.A, speed: state.cars.A.speed }, B: { ...poses.B, speed: state.cars.B.speed } };
    return this.travelling.shot(state.track, cars, time, state.phase === 'RACE' && now >= state.sessionStartAt, state.soloTest);
  }
}
