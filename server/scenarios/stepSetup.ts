/**
 * Mise en place d'une étape de scénario (stock, ramassables, pannes, objets) et règles de retour arrière.
 * Reprend ce que Tutorial.enter fait pour les leçons, mais à partir de données déclaratives.
 * Liens : server/modes/Tutorial.ts, server/scenarios/ScenarioEngine.ts.
 */
import type { Team, ItemKind } from '../types.js';
import { config } from '../config.js';
import { nearestOnTrack } from '../geometry.js';
import { lockTableFormat, playAreaFor } from '../tableStations.js';
import { generatePreset } from '../track/MapGenerator.js';
import { TEAMS } from '../rules/session/rulesBasics.js';
import type { GameRules } from '../rules/GameRules.js';
import type { KeepRule, StepSetup } from './scenarioTypes.js';

/** Installe le circuit prédéfini et lance la course, comme le tutoriel, sans en reprendre les garde-fous. */
export function startPresetRace(rules: GameRules): void {
  const s = rules.state;
  if (s.phase !== 'LOBBY' && s.phase !== 'SETUP' && s.phase !== 'MAP') return;
  lockTableFormat(s);
  s.mapMode = 'table';
  rules.startRace(generatePreset(playAreaFor(s)));
}

/** Immobilise une voiture et annonce la panne, comme une vraie défaillance qui réclame deux joueurs. */
export function breakDown(rules: GameRules, team: Team): void {
  const car = rules.state.cars[team];
  if (!car.disabled) {
    car.hp = 0;
    car.disabled = true;
    car.speed = 0;
    car.velocity = { x: 0, y: 0 };
  }
  // Une voiture déjà en panne (choc précédent) annonce quand même la panne : l'étape attend cet événement.
  rules.host.feedback('carDisabled', car.pos.x, car.pos.y, team);
}

/** Remet en piste une voiture encore en panne quand son étape est quittée ou passée. */
export function restoreCar(rules: GameRules, team: Team): void {
  const s = rules.state, car = s.cars[team];
  if (!car.disabled || !s.track) return;
  car.disabled = false;
  car.hp = config.hpMax;
  car.respawnUntil = 0;
  car.stunUntil = 0;
  car.invulnUntil = rules.now + config.invulnAfterHitS * 1000;
  rules.respawnAtCheckpoint(car);
  rules.automaticPilot.forget(team);
  s.repairProgress[team] = 0;
}

/** Donne ou retire le stock d'une équipe, armé ou non. */
export function giveStock(rules: GameRules, team: Team, item: ItemKind | null, armed: boolean): void {
  const car = rules.state.cars[team];
  car.heldItem = item;
  car.itemArmed = false;
  car.itemArmExpiry = 0;
  if (item && armed) rules.onPower(team);
}

/** Applique la mise en place d'une étape ; `later` programme la seconde panne décalée. */
export function applySetup(rules: GameRules, setup: StepSetup, later: (ms: number, run: () => void) => void): void {
  const s = rules.state;
  if (setup.clear) { s.walls = []; s.arcs = []; s.boostGates = []; s.stones = []; }
  if (setup.driveMode) for (const team of TEAMS) if (s.driveMode[team] !== setup.driveMode) rules.toggleDriveMode(team);
  if (setup.pickup) {
    for (const team of TEAMS) giveStock(rules, team, null, false);
    // Tous les ramassables prennent le type demandé : l'étape ne laisse pas de choix aux joueurs.
    for (const p of s.pickups) { p.respawnAt = 0; p.kind = setup.pickup; }
  }
  if (setup.stock) for (const team of TEAMS) giveStock(rules, team, setup.stock.item, !!setup.stock.armed);
  if (setup.breakdown) {
    if (setup.breakdown.team) {
      if (setup.breakdown.fromTrackEdge) aimAtTrackEdge(rules, setup.breakdown.team);
      else breakDown(rules, setup.breakdown.team);
      return;
    }
    breakDown(rules, 'A');
    if (setup.breakdown.gapMs > 0) later(setup.breakdown.gapMs, () => breakDown(rules, 'B'));
    else breakDown(rules, 'B');
  }
}

/** Oriente la voiture vers le bord extérieur et la laisse rouler jusqu’au contact physique. */
function aimAtTrackEdge(rules: GameRules, team: Team): void {
  const { track, cars } = rules.state;
  if (!track) return;
  const car = cars[team];
  if (car.disabled) restoreCar(rules, team);
  const { index } = nearestOnTrack(car.pos, track);
  const edge = track.outerEdge[index];
  car.angle = Math.atan2(edge.y - car.pos.y, edge.x - car.pos.x);
  car.speed = Math.min(car.speed, 90);
}

/** Retire ce que l'étape quittée avait installé et qui pèserait sur la suivante. */
export function leaveSetup(rules: GameRules, setup: StepSetup | undefined): void {
  if (!setup?.breakdown || setup.keepBroken) return;
  for (const team of setup.breakdown.team ? [setup.breakdown.team] : TEAMS) restoreCar(rules, team);
  if (setup.breakdown.team) {
    if (setup.breakdown.fromTrackEdge) rules.inputs[setup.breakdown.team] = { steer: 0, throttle: 0 };
    rules.releaseAllPads();
  }
}

/** Indique si le contexte d'un geste (bonus armé, zone posée) a disparu avant que l'équipe l'utilise. */
export function keepViolated(rules: GameRules, rule: KeepRule['rule'], team: Team): boolean {
  const s = rules.state;
  if (rule === 'armed') return !s.cars[team].itemArmed;
  return !s.boostGates.some(gate => gate.team === team);
}
