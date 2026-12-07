/**
 * Copilote IA du mode VS CPU : après un délai de réaction, arme le stock avec POWER puis joue le geste du bonus (lance-pierre, zone d'accélération) ou lâche l'encre.
 * Chaque action passe par les règles des humains (`onPower`, `onSlingshot`, `onBoostGate`) : mêmes validations, mêmes limites de traction, de longueur et de réservation du geste.
 * Liens : server/rules/gameplay/armedItems.ts, server/rules/gameplay/ink/inkItem.ts, server/modes/cpu/cpuLevels.ts.
 */
import type { Team, Vec2 } from '../../types.js';
import { config } from '../../config.js';
import { nearestOnTrack, slingshotShot } from '../../geometry.js';
import { armedPickup } from '../../rules/armedPickup.js';
import { other } from '../../rules/session/rulesBasics.js';
import type { GameRules } from '../../rules/GameRules.js';
import { cpuLevel } from './cpuLevels.js';
import { advanceAlongTrack, boostGateEnds } from './trackAhead.js';

/** Attente avant de réessayer un geste refusé ou une cible indisponible (ms). */
const RETRY_MS = 500;
/** Distance devant la voiture où la zone d'accélération est posée : trop près elle est manquée, trop loin elle expire (px). */
const GATE_AHEAD_PX: readonly [number, number] = [170, 330];
/** Nombre de tentatives d'un geste avant d'attendre le prochain bonus. */
const MAX_TRIES = 6;

/** Joue les bonus du copilote de l'équipe ordinateur. */
export class CpuCopilot {
  /** Bonus dont l'emploi est en préparation, pour détecter un nouveau stock. */
  private kind: string | null = null;
  /** Instant où l'IA agit sur ce bonus. */
  private dueAt = 0;
  private tries = 0;

  constructor(private readonly rules: GameRules, private readonly team: Team) {}

  /** Repère un nouveau bonus, attend le délai de réaction puis l'emploie. */
  tick(now: number): void {
    const { rules, team } = this, car = rules.state.cars[team];
    if (car.heldItem === null) { this.kind = null; return; }
    if (car.heldItem !== this.kind) {
      const [min, max] = cpuLevel(rules.state.params.difficulty).reactionMs;
      this.kind = car.heldItem;
      this.tries = 0;
      this.dueAt = now + min + rules.rng() * (max - min);
    }
    if (now < this.dueAt || car.disabled || car.respawnUntil > now) return;
    if (this.tries >= MAX_TRIES) return;
    if (car.heldItem === 'ink') this.ink(now);
    else if (car.heldItem === 'slingshot') this.sling(now);
    else this.boost(now);
  }

  /** Attend une condition (cible hors jeu, geste partagé tenu par l'autre équipe) sans compter d'échec. */
  private wait(now: number): void { this.dueAt = now + RETRY_MS; }

  /** Réessaie plus tard un geste que les règles ont refusé ; après trop d'échecs l'IA attend le bonus suivant. */
  private retry(now: number): void { this.dueAt = now + RETRY_MS; this.tries++; }

  /** Vrai si la voiture adverse peut être touchée : en course, hors panne et hors feux de reprise. */
  private victimReachable(now: number): boolean {
    const victim = this.rules.state.cars[other(this.team)];
    return !victim.disabled && victim.respawnUntil <= now;
  }

  /** Vrai si l'autre équipe tient le geste partagé : il faut attendre qu'elle l'ait joué ou perdu. */
  private gestureTaken(): boolean {
    const armed = armedPickup(this.rules.state);
    return !!armed && armed.team !== this.team;
  }

  /** Lâche l'encre sur le pilote adverse. */
  private ink(now: number): void {
    if (!this.victimReachable(now)) return this.wait(now);
    this.rules.onPower(this.team);
    if (this.rules.state.cars[this.team].heldItem === 'ink') this.retry(now);
  }

  /** Arme le lance-pierre, laisse le temps de viser, puis tire sur la voiture adverse. */
  private sling(now: number): void {
    const { rules, team } = this, car = rules.state.cars[team];
    if (!this.victimReachable(now) || this.gestureTaken()) return this.wait(now);
    if (!car.itemArmed) {
      rules.onPower(team);
      this.dueAt = now + cpuLevel(rules.state.params.difficulty).aimMs;
      return;
    }
    const target = this.aimPoint();
    const pull = (config.slingMinPullPx + config.slingMaxPullPx) / 2;
    const { range } = slingshotShot({ x: 0, y: 0 }, { x: -pull, y: 0 }, config);
    const dir = this.fireDirection(target, range, pull);
    const anchor = { x: target.x - dir.x * range, y: target.y - dir.y * range };
    const pouch = { x: anchor.x - dir.x * pull, y: anchor.y - dir.y * pull };
    if (!rules.onSlingshot({ type: 'Slingshot', t: now, team, anchor, pouch })) this.retry(now);
  }

  /** Point visé : la voiture adverse, avancée sur le circuit selon le niveau, avec l'erreur de visée du niveau. */
  private aimPoint(): Vec2 {
    const { rules, team } = this, s = rules.state, victim = s.cars[other(team)], level = cpuLevel(s.params.difficulty);
    const travel = victim.speed * config.stoneTelegraphS * level.lead;
    const base = s.track ? advanceAlongTrack(s.track, victim.pos, travel) : victim.pos;
    const angle = rules.rng() * Math.PI * 2, error = rules.rng() * level.aimErrorPx;
    return { x: base.x + Math.cos(angle) * error, y: base.y + Math.sin(angle) * error };
  }

  /** Direction du tir : depuis sa voiture vers la cible, tournée au besoin pour garder la fourche et la poche sur la table. */
  private fireDirection(target: Vec2, range: number, pull: number): Vec2 {
    const from = this.rules.state.cars[this.team].pos;
    const base = Math.atan2(target.y - from.y, target.x - from.x);
    const inside = (p: Vec2) => p.x >= 0 && p.x <= config.logicalWidth && p.y >= 0 && p.y <= config.logicalHeight;
    for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const angle = base + turn * Math.PI / 4, dir = { x: Math.cos(angle), y: Math.sin(angle) };
      if (inside({ x: target.x - dir.x * range, y: target.y - dir.y * range })
        && inside({ x: target.x - dir.x * (range + pull), y: target.y - dir.y * (range + pull) })) return dir;
    }
    return { x: Math.cos(base), y: Math.sin(base) };
  }

  /** Arme la zone d'accélération puis la pose en travers du circuit devant sa voiture. */
  private boost(now: number): void {
    const { rules, team } = this, s = rules.state, car = s.cars[team], track = s.track;
    if (!track || this.gestureTaken()) return this.wait(now);
    if (!car.itemArmed) {
      rules.onPower(team);
      this.dueAt = now + cpuLevel(s.params.difficulty).aimMs;
      return;
    }
    const [near, far] = GATE_AHEAD_PX;
    const ahead = Math.max(near, Math.min(far, car.speed * 1.2));
    const ends = boostGateEnds(track, rules.automaticPilot.indexOf(team) ?? nearestOnTrack(car.pos, track).index, ahead);
    if (!ends || !rules.onBoostGate({ type: 'BoostGate', t: now, team, a: ends[0], b: ends[1] })) this.retry(now);
  }
}
