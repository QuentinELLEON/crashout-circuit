/**
 * Mode VS CPU : une équipe humaine (pilote et copilote) affronte une équipe jouée par l'ordinateur sur le circuit prédéfini.
 * Les deux places de l'équipe IA sont marquées prises et connectées (nom « IA ») : la table y masque ses commandes et aucun téléphone ne peut les réserver.
 * Liens : server/modes/cpu/CpuTeam.ts, server/rules/session/seatSetup.ts (préparation), server/net/tableCommands.ts (StartVsCpu).
 * Fonctions appelées par les méthodes de GameRules (server/rules/GameRules.ts), qui garde l'état et délègue ici.
 */
import { generatePreset } from '../../track/MapGenerator.js';
import { lockTableFormat, playAreaFor } from '../../tableStations.js';
import { CpuTeam } from './CpuTeam.js';
import type { GameRules } from '../../rules/GameRules.js';
import { CPU_NAME, seatsOf } from './cpuSeats.js';

/** Ouvre la préparation d'une partie VS CPU depuis l'accueil ; l'IA prend l'équipe rose, ou la cyan si seule celle-ci est libre. */
export function startVsCpu(rules: GameRules): boolean {
  const s = rules.state;
  if (s.phase !== 'LOBBY' || s.soloTest || s.tutorial || s.scenario || s.vsCpu) return false;
  const team = (['B', 'A'] as const).find(t => seatsOf(t).every(seat => !s.seats[seat].taken));
  if (!team) return false;
  s.vsCpu = { team };
  for (const seat of seatsOf(team)) {
    s.seats[seat] = { taken: true, connected: true, name: CPU_NAME };
    s.seatDevices[seat] = 'table';
  }
  rules.enterSetup();
  return true;
}

/** Lance la course sur le circuit prédéfini une fois les postes humains prêts, avec l'équipe IA en jeu. */
export function startVsCpuRace(rules: GameRules): void {
  const s = rules.state, cpu = s.vsCpu;
  if (!cpu) return;
  lockTableFormat(s);
  s.mapMode = 'table';
  rules.cpu = new CpuTeam(rules, cpu.team);
  rules.startRace(generatePreset(playAreaFor(s)));
}

/** Rend les places de l'IA et oublie l'équipe ordinateur en revenant à l'accueil. */
export function clearVsCpu(rules: GameRules): void {
  const s = rules.state, cpu = s.vsCpu;
  rules.cpu = null;
  if (!cpu) return;
  s.vsCpu = null;
  for (const seat of seatsOf(cpu.team)) s.seats[seat] = { taken: false, connected: false };
}
