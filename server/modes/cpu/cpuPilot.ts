/**
 * Pilote IA du mode VS CPU : suit le circuit avec le pilote automatique, évite les obstacles de l'adversaire et ramasse les bonus sur son chemin.
 * Il conduit par `onPilotInput`, le même chemin que le volant d'un téléphone : direction bornée, vitesse limitée par la difficulté.
 * Liens : server/modes/AutomaticPilot.ts, server/modes/cpu/cpuAvoidance.ts, server/rules/gameplay/driving.ts.
 */
import type { Team } from '../../types.js';
import { config } from '../../config.js';
import { nearestOnTrack } from '../../geometry.js';
import { speedScale } from '../../rules/raceSettings.js';
import type { GameRules } from '../../rules/GameRules.js';
import { laneOf } from '../AutomaticPilot.js';
import { cpuLevel } from './cpuLevels.js';
import { chooseLane, hazardsFor, usableReach } from './cpuAvoidance.js';
import { samplesAhead, type TrackSample } from './trackAhead.js';

/** Distance de la prise d'un bonus sur laquelle la voiture se décale pour le ramasser (px). */
const PICKUP_DETOUR_PX = 90;

/** Conduit la voiture de l'équipe ordinateur à chaque pas de la course. */
export class CpuPilot {
  constructor(private readonly rules: GameRules, private readonly team: Team) {}

  /** Envoie les ordres de direction et d'accélération de ce pas ; une voiture en panne ou en attente des feux reste immobile. */
  tick(now: number): void {
    const { rules, team } = this, s = rules.state, track = s.track, car = s.cars[team];
    if (!track) return;
    if (car.disabled || car.respawnUntil > now) { this.send(now, 0, 0); return; }
    const level = cpuLevel(s.params.difficulty);
    const from = rules.automaticPilot.indexOf(team) ?? nearestOnTrack(car.pos, track).index;
    const samples = samplesAhead(track, from, level.lookAheadPx + car.speed * .3);
    const lane = chooseLane(samples, hazardsFor(s, team, now), this.preferredLane(samples));
    rules.automaticPilot.setLane(team, lane);
    const command = rules.automaticPilot.command(car, track, s.trackVersion);
    // La commande vise une vitesse en px/s ; le plafond réel dépend de la difficulté, comme pour un humain.
    const cap = config.vMaxFwd * speedScale(s.params.difficulty);
    this.send(now, Math.min(1, command.throttle * config.vMaxFwd / cap) * level.throttle, command.steer);
  }

  /** Voie habituelle de l'équipe, ou voie du prochain bonus proche tant que le stock du copilote est vide. */
  private preferredLane(samples: readonly TrackSample[]): number {
    const { rules, team } = this, s = rules.state, home = laneOf(team);
    if (s.cars[team].heldItem !== null) return home;
    const reach = usableReach(samples);
    let best: { travelled: number; lane: number } | null = null;
    for (const pickup of s.pickups) {
      if (pickup.respawnAt !== 0) continue;
      let near: TrackSample | null = null, gap = Infinity;
      for (const sample of samples) {
        const d = Math.hypot(sample.at.x - pickup.pos.x, sample.at.y - pickup.pos.y);
        if (d < gap) { gap = d; near = sample; }
      }
      if (!near || gap > reach + PICKUP_DETOUR_PX || (best && best.travelled <= near.travelled)) continue;
      const lane = (pickup.pos.x - near.at.x) * near.normal.x + (pickup.pos.y - near.at.y) * near.normal.y;
      best = { travelled: near.travelled, lane };
    }
    return best ? best.lane : home;
  }

  /** Transmet la commande aux règles comme le ferait un volant. */
  private send(now: number, throttle: number, steer: number): void {
    this.rules.onPilotInput(this.team, { type: 'PilotInput', t: now, team: this.team, throttle, steer });
  }
}
