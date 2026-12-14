/**
 * Niveaux de jeu de l'équipe ordinateur (mode VS CPU) : réactivité du copilote, précision de visée et prudence du pilote.
 * Le niveau est celui de `params.difficulty` (facile, moyen, difficile), réglé depuis le panneau de course comme pour les humains.
 * Liens : server/modes/cpu/CpuTeam.ts, server/rules/raceSettings.ts (la difficulté règle aussi la vitesse de toutes les voitures).
 */
import type { Difficulty } from '../../types.js';

/** Réglages de l'IA pour une difficulté donnée. */
export interface CpuLevel {
  /** Délai de réaction du copilote entre l'obtention d'un bonus et son emploi, tiré dans [min, max] (ms). */
  reactionMs: readonly [number, number];
  /** Délai entre l'armement du bonus et le geste, comme un doigt qui vise (ms). */
  aimMs: number;
  /** Erreur de visée maximale du lance-pierre (px). */
  aimErrorPx: number;
  /** Part de l'avance de la cible que la visée anticipe : 0 vise où la voiture est, 1 où elle sera à l'impact. */
  lead: number;
  /** Part de l'accélération disponible que le pilote utilise. */
  throttle: number;
  /** Distance de détection des obstacles devant la voiture (px). */
  lookAheadPx: number;
  /** Délai avant que l'équipe se remette à réparer une voiture tombée (ms). */
  repairDelayMs: number;
}

const LEVELS: Record<Difficulty, CpuLevel> = {
  easy: { reactionMs: [1500, 3000], aimMs: 900, aimErrorPx: 110, lead: 0, throttle: .85, lookAheadPx: 150, repairDelayMs: 1800 },
  medium: { reactionMs: [800, 1600], aimMs: 500, aimErrorPx: 55, lead: .7, throttle: .93, lookAheadPx: 210, repairDelayMs: 1000 },
  hard: { reactionMs: [350, 800], aimMs: 250, aimErrorPx: 18, lead: 1, throttle: 1, lookAheadPx: 280, repairDelayMs: 500 },
};

/** Donne les réglages de l'IA pour la difficulté de la partie. */
export const cpuLevel = (difficulty: Difficulty): CpuLevel => LEVELS[difficulty] ?? LEVELS.easy;
