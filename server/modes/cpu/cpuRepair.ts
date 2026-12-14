/**
 * Réparation de l'équipe IA : quand sa voiture est tombée, les deux postes maintiennent leur clé de réparation jusqu'à la remise en piste.
 * Liens : server/rules/gameplay/repairDamage.ts (onPadHold, updateRepair), server/modes/cpu/cpuLevels.ts.
 * Passe par `onPadHold` : la jauge se remplit au rythme des règles, comme pour deux joueurs.
 */
import type { Team } from '../../types.js';
import type { GameRules } from '../../rules/GameRules.js';
import { cpuLevel } from './cpuLevels.js';

const ROLES = ['pilot', 'copilot'] as const;

/** Maintient ou relâche les deux clés de réparation de l'équipe selon l'état de sa voiture. */
export class CpuRepair {
  /** Instant où la panne a été constatée, 0 quand la voiture roule. */
  private downSince = 0;

  constructor(private readonly rules: GameRules, private readonly team: Team) {}

  /** Appuie après le délai de réaction de la difficulté, relâche dès que la voiture est repartie ou que la pause a coupé les appuis. */
  tick(now: number): void {
    const { rules, team } = this, s = rules.state, car = s.cars[team];
    const held = ROLES.map(role => s.repairPads[`${team}-${role}`].held);
    if (!car.disabled) {
      this.downSince = 0;
      if (held.some(Boolean)) this.press(now, false);
      return;
    }
    this.downSince ||= now;
    if (now - this.downSince >= cpuLevel(s.params.difficulty).repairDelayMs && !held.every(Boolean)) this.press(now, true);
  }

  /** Envoie l'appui ou le relâchement des deux postes. */
  private press(now: number, on: boolean): void {
    for (const role of ROLES) this.rules.onPadHold({ type: 'PadHold', t: now, team: this.team, role, on });
  }
}
