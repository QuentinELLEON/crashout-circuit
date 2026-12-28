/** Rejoue une manche d'essai hors réseau sur une piste du jeu. */
import { demoTrack } from './demoTrack.js';
import type { RaceCar, RaceIncident, RaceViewState } from '../../server/protocol/raceView.js';
import type { Team, TrackGeometry } from '../../server/types.js';
import { LOGICAL_H, LOGICAL_W } from '../../server/layout.js';

type Key = readonly [seconds: number, laps: number];
const RUNS: Record<Team, readonly Key[]> = {
  A: [[4, 0], [10, .41], [13, .61], [19, .94], [23, 1.16], [25, 1.2], [30, 1.46], [35, 1.75], [41, 2]],
  B: [[4, 0], [10, .36], [13, .67], [19, 1.02], [23, 1.28], [29, 1.59], [35, 1.59], [41, 1.89]],
};
const INCIDENTS: { second: number; kind: RaceIncident['kind']; team: Team }[] = [
  { second: 23, kind: 'stone', team: 'A' }, { second: 29, kind: 'fall', team: 'B' },
];
const BOOST_FROM = 10, BOOST_UNTIL = 11.6, REPAIR_AT = 33.2, RETURN_AT = 35, FINISH_AT = 41;

/** Recrée les mêmes événements afin de comparer le rythme et les voix. */
export function createDemoRace(origin: number) {
  const track = demoTrack();
  let incidentIndex = 0;
  return {
    frame(t: number): RaceViewState {
      const current = (t - origin) / 1000;
      const phase = current < 1 ? 'READY' : current >= FINISH_AT ? 'RESULT' : 'RACE';
      const cars = { A: demoCar('A', current, origin, track), B: demoCar('B', current, origin, track) };
      return {
        theme: 'classic', phase, track, trackVersion: 1, pausedAt: 0, soloTest: false, winner: phase === 'RESULT' ? 'A' : null,
        sessionStartAt: origin + 4000, raceDeadline: 0, walls: [], arcs: [], boostGates: [], stones: [], pickups: [], tangibles: {},
        cars, params: { logicalWidth: LOGICAL_W, logicalHeight: LOGICAL_H, wallWidthPx: 20, stoneRadiusPx: 66, lapsToWin: 2, hpMax: 100 },
      };
    },
    incident(t: number): RaceIncident | undefined {
      const marker = INCIDENTS[incidentIndex];
      if (!marker || t < origin + marker.second * 1000) return;
      incidentIndex++;
      const pos = demoCar(marker.team, marker.second, origin, track).pos;
      return { t: origin + marker.second * 1000, team: marker.team, kind: marker.kind, ...pos };
    },
  };
}

/** Place le kart dans son secteur et conserve la cohérence entre repères et image. */
function demoCar(team: Team, t: number, origin: number, track: TrackGeometry): RaceCar {
  const progress = lapsAt(RUNS[team], t), lap = Math.floor(progress);
  const checkpoints = track.featureIndices.checkpoints, n = track.centerline.length;
  const q = (progress - lap) * checkpoints.length, sector = Math.floor(q), next = (sector + 1) % checkpoints.length;
  const index = checkpoints[sector] + (q - sector) * ((checkpoints[next] - checkpoints[sector] + n) % n);
  const a = track.centerline[Math.floor(index) % n], b = track.centerline[(Math.floor(index) + 1) % n];
  const dx = b.x - a.x, dy = b.y - a.y, angle = Math.atan2(dy, dx), f = index % 1;
  const side = team === 'A' ? -19 : 19;
  const pos = { x: a.x + dx * f - Math.sin(angle) * side, y: a.y + dy * f + Math.cos(angle) * side };
  const disabled = team === 'B' && t >= 29 && t < REPAIR_AT;
  const respawn = team === 'B' && t >= REPAIR_AT && t < RETURN_AT;
  const speed = disabled || respawn || t < 4 || t >= FINISH_AT ? 0 : (lapsAt(RUNS[team], t + .025) - progress) * 145000;
  return {
    pos, angle, speed, lap, checkpointIndex: next, hp: disabled ? 0 : team === 'A' && t >= 23 ? 52 : 100, disabled,
    respawnUntil: respawn ? origin + RETURN_AT * 1000 : 0,
    boostUntil: team === 'B' && t >= BOOST_FROM && t < BOOST_UNTIL ? origin + BOOST_UNTIL * 1000 : 0,
    ghostUntil: 0, invulnUntil: 0, stunUntil: 0, inkUntil: 0,
  };
}

function lapsAt(keys: readonly Key[], t: number): number {
  for (let i = 1; i < keys.length; i++) {
    const [end, target] = keys[i], [start, base] = keys[i - 1];
    if (t <= end) return base + (target - base) * Math.max(0, (t - start) / (end - start));
  }
  return keys[keys.length - 1][1];
}
