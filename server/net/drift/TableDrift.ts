/** Réserve un doigt de table à la voiture réellement touchée et libère les prises périmées. */
import { closestOnSegment, dist } from '../../geometry.js';
import { driftGripRadius, driftPractice, driftSwipeSide } from '../../protocol/pilotDrift.js';
import type { PilotDriftMsg, Team, Vec2 } from '../../types.js';
import type { GameRules } from '../../rules/GameRules.js';
import { driftAvailable } from '../../rules/gameplay/drift/driftAvailability.js';

type Hold = { client: symbol; id: number; angle: number; origin: Vec2; expiresAt: number; aimed: boolean };
const TEAMS = ['A', 'B'] as const;
const HOLD_MS = 1450;

export class TableDrift {
  private readonly holds = new Map<Team, Hold>();

  constructor(private readonly rules: GameRules) {}

  /** Suit une prise sans accepter d'identifiant d'équipe envoyé par la table. */
  handle(client: symbol, msg: PilotDriftMsg): void {
    const now = this.rules.now;
    if (!Number.isSafeInteger(msg.gesture) || msg.gesture <= 0) return;
    this.expire(now);
    const existing = TEAMS.find(team => {
      const hold = this.holds.get(team);
      return hold?.client === client && hold.id === msg.gesture;
    });
    if (msg.action === 'end') { if (existing) this.release(existing); return; }
    if (!msg.at || !Number.isFinite(msg.at.x) || !Number.isFinite(msg.at.y)) return;
    if (msg.action === 'start' && !existing) this.start(client, msg.gesture, msg.at, now);
    else if (msg.action === 'aim' && existing) this.aim(existing, msg.at, now);
  }

  /** Associe la prise à une voiture proche de sa position récente. */
  private start(client: symbol, id: number, origin: Vec2, now: number): void {
    let best: Team | undefined, nearest = driftGripRadius(this.rules.state);
    for (const team of TEAMS) {
      if (this.holds.has(team) || !driftAvailable(this.rules.state, team, now)) continue;
      const car = this.rules.state.cars[team];
      const prior = { x: car.pos.x - car.velocity.x * .09, y: car.pos.y - car.velocity.y * .09 };
      const distance = dist(origin, closestOnSegment(origin, prior, car.pos));
      if (distance < nearest) { best = team; nearest = distance; }
    }
    if (!best) return;
    const car = this.rules.state.cars[best];
    const expiresAt = now + (driftPractice(this.rules.state) ? 2200 : HOLD_MS);
    this.holds.set(best, { client, id, origin, angle: car.angle, expiresAt, aimed: false });
    car.driftGripUntil = expiresAt;
  }

  /** Déduit le sens du drift à partir du mouvement du doigt dans le repère de la voiture. */
  private aim(team: Team, at: Vec2, now: number): void {
    const hold = this.holds.get(team)!;
    if (hold.aimed || !driftAvailable(this.rules.state, team, now)) return;
    const side = driftSwipeSide(hold.origin, at, hold.angle);
    if (side === null) return;
    hold.aimed = true;
    this.rules.state.cars[team].drift = { side, progress: 0, expiresAt: hold.expiresAt };
    this.rules.scenarioEvent({ kind: 'driftAim', team });
  }

  /** Libère un doigt levé, une table déconnectée ou toutes les prises au changement de phase. */
  clear(client?: symbol): void {
    for (const [team, hold] of this.holds) if (!client || hold.client === client) this.release(team);
  }

  /** Retire les candidats expirés ou incompatibles avec une nouvelle action de course. */
  expire(now: number): void {
    for (const [team, hold] of this.holds) {
      if (hold.expiresAt <= now || !driftAvailable(this.rules.state, team, now)) this.release(team);
    }
  }

  /** Annule la charge sans retirer une relance déjà gagnée. */
  private release(team: Team): void {
    this.holds.delete(team);
    const car = this.rules.state.cars[team];
    delete car.drift;
    delete car.driftGripUntil;
  }
}
