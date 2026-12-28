/** Limite la diffusion publique aux données de course nécessaires au rendu. */
import type { Car, GameState, Vec2 } from '../types.js';
import type { RaceCar, RaceViewState, SpectatorScenario } from '../protocol/raceView.js';
import { isPhoneStation } from '../tableStations.js';
import { scenarioById } from '../scenarios/catalog/index.js';

/** La tache d'encre n'est publique que pour un pilote sur téléphone : sur la table elle couvre ses commandes, sur la Wii elle ne se voit pas. */
function carView(car: Car, phonePilot: boolean): RaceCar {
  const { pos, angle, speed, lap, hp, checkpointIndex, disabled, respawnUntil, boostUntil, ghostUntil, invulnUntil, stunUntil } = car;
  return { pos, angle, speed, lap, hp, checkpointIndex, disabled, respawnUntil, boostUntil, ghostUntil, invulnUntil, stunUntil, inkUntil: phonePilot ? car.inkUntil : 0 };
}

/** Allège les tracés publics tout en conservant leurs extrémités. */
function previewStroke(points: readonly Vec2[] | null): readonly Vec2[] | null {
  const maxPoints = 160;
  if (!points || points.length <= maxPoints) return points;
  return Array.from({ length: maxPoints }, (_, index) => points[Math.round(index * (points.length - 1) / (maxPoints - 1))]);
}

/** Réduit l'état du scénario à ce que le public peut voir. */
function scenarioView(state: GameState): SpectatorScenario | null {
  const sc = state.scenario, def = sc && scenarioById(sc.id);
  if (!sc || !def) return null;
  const step = def.steps[sc.step];
  return { id: def.id, title: def.title, mode: sc.mode, step: Math.min(sc.step + 1, def.steps.length), total: def.steps.length,
    stepTitle: sc.mode === 'demo' && step ? step.title : null, finished: sc.finished };
}

export function spectatorState(state: GameState, track: boolean, draft?: RaceViewState['draft']): RaceViewState {
  const { phase, theme, soloTest, trackVersion, pausedAt, winner, sessionStartAt, raceDeadline,
    walls, arcs, boostGates, stones, pickups, params } = state;
  const { logicalWidth, logicalHeight, wallWidthPx, stoneRadiusPx, lapsToWin, hpMax } = params;
  const tangibles: RaceViewState['tangibles'] = {};
  for (const [id, item] of Object.entries(state.tangibles)) {
    const { x, y, kind, active, status } = item;
    if (kind === 'pylon' && status === 'placed') tangibles[Number(id)] = { x, y, kind, active, status };
  }
  return { phase, theme, soloTest, trackVersion, pausedAt, winner, sessionStartAt, raceDeadline,
    draft: draft && { anchors: draft.anchors, strokes: { A: previewStroke(draft.strokes.A), B: previewStroke(draft.strokes.B) } },
    scenarioBanner: scenarioView(state),
    track: track ? state.track : null, walls, arcs, boostGates, stones, pickups, tangibles,
    cars: { A: carView(state.cars.A, isPhoneStation(state, 'A', 'pilot')), B: carView(state.cars.B, isPhoneStation(state, 'B', 'pilot')) },
    params: { logicalWidth, logicalHeight, wallWidthPx, stoneRadiusPx, lapsToWin, hpMax } };
}
