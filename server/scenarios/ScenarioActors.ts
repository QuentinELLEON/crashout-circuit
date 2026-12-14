/**
 * Acteurs simulés d'un scénario : un rôle qu'aucun humain ne tient est joué par un pilote automatique ou un copilote scripté.
 * Chaque action passe par les mêmes règles qu'un joueur (POWER, geste, pad de réparation), sauf les événements de
 * connexion qui n'ont pas d'appareil à émettre : ils sont marqués `by: 'actor'` dans le journal.
 * Liens : server/scenarios/ScenarioEngine.ts, server/modes/AutomaticPilot.ts.
 */
import type { Team, Vec2 } from '../types.js';
import { config } from '../config.js';
import { dist, nearestOnTrack, slingshotShot } from '../geometry.js';
import { TEAMS } from '../rules/session/rulesBasics.js';
import { applyTouchTangible } from '../rules/gameplay/tangiblesRules.js';
import { restoreCar } from './stepSetup.js';
import type { ScenarioEngine } from './ScenarioEngine.js';
import type { ActorCue, ScenarioEventKind } from './scenarioTypes.js';

const other = (team: Team): Team => (team === 'A' ? 'B' : 'A');
const RETRY_MS = 800;

/** Joue les rôles absents : conduite automatique en continu, puis les gestes scriptés demandés par l'étape. */
export class ScenarioActors {
  /** Instant jusqu'auquel un test de direction scripté garde la main sur le pilote automatique. */
  private override: Record<Team, number> = { A: 0, B: 0 };
  /** Instant où une voiture sans pilote humain est tombée en panne hors étape de panne. */
  private fellAt: Partial<Record<Team, number>> = {};
  private laneUntil: Partial<Record<Team, number>> = {};

  constructor(private readonly engine: ScenarioEngine) {}

  /**
   * Programme les gestes de l'étape ; en Évaluation personne d'autre que les humains n'agit.
   * `readMs` laisse le temps de lire la consigne : tous les gestes sont décalés d'autant, sans changer leur écart.
   */
  schedule(cues: readonly ActorCue[] | undefined, readMs = 0): void {
    if (this.engine.mode !== 'demo') return;
    const seat = this.engine.sc.guide?.seat;
    const teams: readonly Team[] = seat ? [seat === 'A-copilot' ? 'A' : 'B'] : TEAMS;
    for (const cue of cues ?? []) {
      const once = cue.who === 'system' && cue.action !== 'chooseDevices';
      for (const team of cue.team ? [cue.team] : once ? teams.slice(0, 1) : teams) {
        this.engine.after(readMs + (cue.afterMs ?? 0) + (team === 'B' ? cue.staggerMs ?? 0 : 0), () => this.play(cue, team));
      }
    }
  }

  /** Exécute le geste d'une équipe si le rôle n'est pas tenu par un humain. */
  private play(cue: ActorCue, team: Team): void {
    if (cue.who !== 'system' && this.engine.isHuman(team, cue.who)) {
      if (cue.action === 'repairPilot') {
        this.engine.after(RETRY_MS, () => this.play(cue, team));
      }
      return;
    }
    const step = this.engine.sc.step;
    this.engine.record('actor', team, `${cue.action}${cue.value ? ` ${cue.value}` : ''}`);
    this.act(cue, team);
    if (cue.until && !this.engine.needDone(team, cue.until)) {
      this.engine.after(cue.retryMs ?? RETRY_MS, () => { if (this.engine.sc.step === step) this.play(cue, team); });
    }
  }

  /** Aiguille l'action vers la règle de jeu correspondante. */
  private act(cue: ActorCue, team: Team): void {
    const { rules } = this.engine, s = rules.state;
    switch (cue.action) {
      case 'steerTest': this.steerTest(team); break;
      case 'toggleDrive': rules.toggleDriveMode(team); break;
      case 'pedal': rules.onPilotInput(team, { type: 'PilotInput', t: 0, team, throttle: 1, steer: 0 }); break;
      case 'power': rules.onPower(team); break;
      case 'collect': this.collect(team); break;
      case 'boostGate': this.boostGate(team); break;
      case 'sling': this.sling(team, other(team)); break;
      case 'repair': this.repair(team); break;
      case 'repairPilot': rules.onPadHold({ type: 'PadHold', team, role: 'pilot', on: true, t: 0 }); break;
      case 'borderPull': this.borderPull(team); break;
      case 'chooseDevices':
        for (const seat of Object.keys(s.seatDevices) as Array<keyof typeof s.seatDevices>) {
          if (seat.startsWith(team)) rules.setSeatDevice({ type: 'SetSeatDevice', t: 0, seat, device: s.seats[seat].connected ? 'phone' : 'table' });
        }
        break;
      case 'confirmSetup': rules.confirmSetup(); break;
      case 'markCircuit': this.engine.emit({ kind: cue.value as ScenarioEventKind, team, by: 'actor' }); break;
      case 'answer': this.engine.answer(team, this.engine.step?.question?.expected ?? 0); break;
      case 'remotePlace': this.remotePlace(team, cue.value === 'move'); break;
      case 'disconnectSeat': this.engine.simulateSeat(team, false); break;
      case 'resumeSeat': this.engine.simulateSeat(team, true); break;
      case 'pause':
        rules.togglePause();
        this.engine.afterPaused(2500, () => rules.togglePause());
        break;
      case 'emit': this.engine.emit({ kind: cue.value as ScenarioEventKind, team, by: 'actor' }); break;
    }
  }

  /** Braque à gauche puis à droite avec de vrais ordres de pilote, puis rend la main à l'automate. */
  private steerTest(team: Team): void {
    const send = (steer: number) => this.engine.run(() => this.engine.rules.onPilotInput(team, { type: 'PilotInput', t: 0, team, throttle: 1, steer }));
    this.override[team] = this.engine.rules.now + 2000;
    send(-1);
    this.engine.after(600, () => send(1));
    this.engine.after(1200, () => send(0));
  }

  /** Place la voiture un peu avant un ramassable du type demandé : elle le prend en roulant. */
  private collect(team: Team): void {
    const { rules } = this.engine, s = rules.state, track = s.track, want = this.engine.forcedItem(team);
    const pickup = s.pickups.find(p => p.respawnAt === 0 && (!want || p.kind === want));
    if (!track || !pickup) return;
    const n = track.centerline.length, at = track.featureIndices.pickups[pickup.id] ?? nearestOnTrack(pickup.pos, track).index;
    const i = (at - 7 + n) % n, a = track.centerline[i], b = track.centerline[(i + 1) % n];
    const car = s.cars[team];
    const heading = Math.atan2(b.y - a.y, b.x - a.x), centre = track.centerline[at % n];
    // La voiture roule dans la voie du ramassable (le côté où il se trouve), pas dans sa voie habituelle : elle le prend.
    const lane = (pickup.pos.x - centre.x) * -Math.sin(heading) + (pickup.pos.y - centre.y) * Math.cos(heading);
    car.pos = { x: a.x - Math.sin(heading) * lane, y: a.y + Math.cos(heading) * lane };
    car.angle = heading;
    car.speed = 0;
    rules.automaticPilot.forget(team);
    rules.automaticPilot.setLane(team, lane);
    this.laneUntil[team] = rules.now + 6000;
  }

  /** Repère un point de la piste devant la voiture, avec sa tangente et la demi-largeur de la piste. */
  private ahead(team: Team, px: number): { at: Vec2; normal: Vec2; half: number } | null {
    const { rules } = this.engine, track = rules.state.track;
    if (!track) return null;
    const n = track.centerline.length, c = track.centerline;
    let i = nearestOnTrack(rules.state.cars[team].pos, track).index;
    for (let travelled = 0, guard = 0; travelled < px && guard < n; guard++) {
      const j = (i + 1) % n;
      travelled += dist(c[i], c[j]);
      i = j;
    }
    const a = c[(i - 1 + n) % n], b = c[(i + 1) % n], len = dist(a, b) || 1;
    return { at: c[i], normal: { x: -(b.y - a.y) / len, y: (b.x - a.x) / len }, half: track.widths[i] / 2 };
  }

  /** Pose deux contacts en travers de la piste devant la voiture, comme les deux doigts d'un copilote. */
  private boostGate(team: Team): void {
    const spot = this.ahead(team, 260);
    if (!spot) return;
    const reach = Math.max(config.boostLenMinPx + 4, Math.min(config.boostLenMaxPx - 4, spot.half * 1.7)) / 2;
    const a = { x: spot.at.x + spot.normal.x * reach, y: spot.at.y + spot.normal.y * reach };
    const b = { x: spot.at.x - spot.normal.x * reach, y: spot.at.y - spot.normal.y * reach };
    this.engine.rules.onBoostGate({ type: 'BoostGate', t: 0, team, a, b });
  }

  /** Tire une pierre sur la voiture adverse avec une traction de lance-pierre valide. */
  private sling(team: Team, victim: Team): void {
    const { rules } = this.engine, target = rules.state.cars[victim].pos, pull = (config.slingMinPullPx + config.slingMaxPullPx) / 2;
    const { range } = slingshotShot({ x: 0, y: 0 }, { x: -pull, y: 0 }, config);
    const anchor = { x: target.x - range, y: target.y };
    rules.onSlingshot({ type: 'Slingshot', t: 0, team, anchor, pouch: { x: anchor.x - pull, y: anchor.y } });
  }

  /** Maintient les deux clés de réparation de l'équipe le temps de remplir la jauge, puis les relâche. */
  private repair(team: Team): void {
    const { rules } = this.engine;
    for (const role of ['pilot', 'copilot'] as const) rules.onPadHold({ type: 'PadHold', t: 0, team, role, on: true });
    this.engine.after(config.repairHoldS * 1000 + 600, () => {
      for (const role of ['pilot', 'copilot'] as const) rules.onPadHold({ type: 'PadHold', t: 0, team, role, on: false });
    });
  }

  /** Tire le bord de la piste vers l'extérieur, au point le plus proche de la voiture. */
  private borderPull(team: Team): void {
    const { rules } = this.engine, track = rules.state.track;
    if (!track) return;
    const hit = nearestOnTrack(rules.state.cars[team].pos, track);
    const i = (hit.index + 20) % track.centerline.length, edge = track.outerEdge[i], c = track.centerline[i];
    const len = dist(edge, c) || 1;
    rules.onBorderPull({ type: 'BorderPull', t: 0, team, x: edge.x, y: edge.y, dx: (edge.x - c.x) / len * 70, dy: (edge.y - c.y) / len * 70 });
  }

  /** Pose le mur du copilote sur la voiture adverse, comme le ferait un téléphone en pose à distance. */
  private remotePlace(team: Team, move: boolean): void {
    const { rules } = this.engine, target = this.ahead(other(team), move ? 420 : 300);
    if (!target) return;
    const logical = { x: config.logicalWidth, y: config.logicalHeight };
    this.engine.run(() => applyTouchTangible(rules, 1, { x: target.at.x / logical.x, y: target.at.y / logical.y, angle: 90 }));
    this.engine.emit({ kind: move ? 'remoteMoved' : 'remotePlaced', team, by: 'actor' });
  }

  /** En démonstration, une voiture tombée hors de la piste (hors étape de panne) est remise en course après un court délai. */
  private rescue(team: Team): void {
    const { rules } = this.engine, step = this.engine.step;
    if (!step || step.setup?.breakdown || step.needs.some(need => need.event === 'repairDone') || this.engine.mode !== 'demo') return;
    this.fellAt[team] ??= rules.now;
    if (rules.now - this.fellAt[team]! < 2500) return;
    this.fellAt[team] = undefined;
    this.engine.record('actor', team, 'remise en piste');
    restoreCar(rules, team);
  }

  /** Conduit à la place des pilotes que personne ne tient (démonstration) ou qui ont perdu leur téléphone. */
  drive(): void {
    const { rules } = this.engine, s = rules.state, track = s.track;
    if (!track || s.phase !== 'RACE' || rules.now < s.sessionStartAt) return;
    for (const team of TEAMS) {
      if (this.engine.drivesToEdge(team)) {
        rules.inputs[team] = { throttle: 1, steer: 0 };
        rules.lastPilotInputAt[team] = rules.now;
        continue;
      }
      const seat = s.seats[`${team}-pilot`];
      const lost = seat.taken && !seat.connected;
      if (!lost && (this.engine.mode !== 'demo' || this.engine.isHuman(team, 'pilot'))) continue;
      if (s.cars[team].disabled) { this.rescue(team); continue; }
      this.fellAt[team] = undefined;
      if (rules.now < this.override[team]) continue;
      if (this.laneUntil[team] !== undefined && rules.now > this.laneUntil[team]!) { rules.automaticPilot.setLane(team, undefined); this.laneUntil[team] = undefined; }
      const command = rules.automaticPilot.command(s.cars[team], track, s.trackVersion);
      rules.inputs[team] = { throttle: s.driveMode[team] === 'pedal' ? Math.min(1, command.throttle * config.vMaxFwd / config.vMaxPedal) : 1, steer: command.steer };
      rules.lastPilotInputAt[team] = rules.now;
    }
  }
}
