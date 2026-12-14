/**
 * Équipe ordinateur du mode VS CPU : un pilote IA, un copilote IA et la réparation, joués à chaque pas de la course.
 * Liens : server/modes/cpu/vsCpuFlow.ts (création et fin), server/PhysicsLoop.ts (appel à chaque pas).
 * L'équipe n'a aucun accès privilégié : elle appelle les mêmes règles que les messages des joueurs (`onPilotInput`, `onPower`, `onSlingshot`, `onBoostGate`, `onPadHold`).
 */
import type { Team } from '../../types.js';
import type { GameRules } from '../../rules/GameRules.js';
import { CpuPilot } from './cpuPilot.js';
import { CpuCopilot } from './cpuCopilot.js';
import { CpuRepair } from './cpuRepair.js';

/** Fait jouer les deux postes de l'équipe ordinateur. */
export class CpuTeam {
  private readonly pilot: CpuPilot;
  private readonly copilot: CpuCopilot;
  private readonly repair: CpuRepair;

  constructor(private readonly rules: GameRules, readonly team: Team) {
    this.pilot = new CpuPilot(rules, team);
    this.copilot = new CpuCopilot(rules, team);
    this.repair = new CpuRepair(rules, team);
  }

  /** Joue un pas : seulement en course, une fois les feux éteints. */
  tick(now: number): void {
    const s = this.rules.state;
    if (s.phase !== 'RACE' || !s.track || now < s.sessionStartAt) return;
    this.repair.tick(now);
    this.pilot.tick(now);
    this.copilot.tick(now);
  }
}
