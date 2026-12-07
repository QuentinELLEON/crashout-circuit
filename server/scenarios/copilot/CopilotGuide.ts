/**
 * Prépare le poste d'un tutoriel copilote et gère ses arrêts pédagogiques.
 * Liens : ScenarioEngine.ts, server/rules/session/sessionControl.ts.
 */
import type { ClientMessage, RemotePlacementTarget, SeatDevice, SeatId, Team } from '../../types.js';
import type { GameRules } from '../../rules/GameRules.js';
import { isPhoneStation } from '../../tableStations.js';
import { shiftRaceTime } from '../../rules/session/sessionControl.js';
import { giveStock, startPresetRace } from '../stepSetup.js';
import type { ScenarioEventKind, ScenarioStep } from '../scenarioTypes.js';

type GuideCommand = Extract<ClientMessage, { type: 'ScenarioGuide' }>;

/** Gère le poste guidé sans faire entrer la course en phase PAUSED. */
export class CopilotGuide {
  private previousAccessibility?: boolean;
  private previousPlacement?: GameRules['state']['tangiblePlacementMode'];
  private previousDevice?: SeatDevice;

  constructor(private readonly rules: GameRules, private readonly mode: 'classic' | 'accessible') {}

  private get data() { return this.rules.state.scenario!.guide!; }
  get team(): Team { return this.data.seat === 'A-copilot' ? 'A' : 'B'; }
  get pausedAt(): number | undefined { return this.data.pausedAt; }
  get connected(): boolean { return this.rules.state.seats[this.data.seat].connected; }

  /** Réutilise la préparation des postes si le copilote n'est pas encore connecté. */
  start(): void {
    const { state } = this.rules;
    const seat = (['A-copilot', 'B-copilot'] as const).find(id => state.seats[id].connected)
      ?? (['A-copilot', 'B-copilot'] as const).find(id => state.seats[id].taken) ?? 'A-copilot';
    state.scenario!.guide = { seat, ready: false };
    if (state.seats[seat].connected) return;
    this.previousDevice = state.seatDevices[seat];
    state.seatDevices[seat] = 'phone';
    this.rules.enterSetup();
  }

  /** Lance le circuit au premier raccordement, puis réapplique le mode si le poste a été repris. */
  prepare(): boolean {
    const { state } = this.rules, { seat, ready } = this.data;
    if (!state.seats[seat].connected) return false;
    const player = state.seats[seat];
    if (!ready) {
      this.previousAccessibility = player.accessible;
      if (this.mode === 'accessible') this.previousPlacement = state.tangiblePlacementMode;
    }
    player.accessible = this.mode === 'accessible';
    if (ready) return true;
    if (this.mode === 'accessible') state.tangiblePlacementMode = 'touch';
    this.data.ready = true;
    startPresetRace(this.rules);
    return true;
  }

  /** Suspend le temps et relâche les appuis avant de montrer la consigne. */
  pause(): boolean {
    if (this.pausedAt !== undefined || this.rules.state.phase !== 'RACE') return false;
    this.data.pausedAt = this.rules.now;
    this.rules.releaseAllPads();
    return true;
  }

  /** Rétablit les échéances et renvoie la durée à reporter sur les acteurs du scénario. */
  resume(): number {
    const at = this.pausedAt;
    if (at === undefined) return 0;
    delete this.data.pausedAt;
    return shiftRaceTime(this.rules, at);
  }

  /** Rétablit le bonus attendu après une étape passée ou un essai expiré. */
  ensureStock(stock: NonNullable<ScenarioStep['guideStock']>): void {
    const car = this.rules.state.cars[this.team];
    if (car.heldItem !== stock.item || car.itemArmed !== stock.armed) {
      giveStock(this.rules, this.team, stock.item, stock.armed);
    }
  }

  /** La consigne appartient au téléphone désigné et à l'étape affichée. */
  accepts(seat: SeatId, msg: GuideCommand, step: string): boolean {
    const state = this.rules.state;
    return seat === this.data.seat && state.seats[seat].connected && msg.step === step && state.phase === 'RACE';
  }

  /** Autorise le geste de la consigne en cours, même pendant l'arrêt pédagogique. */
  expects(step: ScenarioStep, msg: ClientMessage, seat?: SeatId): boolean {
    if (!this.connected) return false;
    const has = (event: ScenarioEventKind, value?: string | number) =>
      step.needs.some(need => need.event === event && (value === undefined || need.value === value));
    switch (msg.type) {
      case 'Power': return seat === this.data.seat && has('phoneArmed');
      case 'PadHold': return msg.on === true && has('repairDone') && this.repairSeat(msg, seat);
      case 'BoostGate': return !seat && msg.team === this.team && has('boostGate');
      case 'SlingshotFork': return !seat && msg.anchors !== null && msg.team === this.team && has('hybridShot');
      case 'RemotePlacement': return seat === this.data.seat && this.expectsPlacement(step, msg.target);
      default: return false;
    }
  }

  /** Accepte les deux clés de réparation de l'équipe du copilote guidé. */
  private repairSeat(msg: Extract<ClientMessage, { type: 'PadHold' }>, seat?: SeatId): boolean {
    if (seat) return seat === this.data.seat || seat === `${this.team}-pilot`;
    return msg.team === this.team && msg.role === 'pilot' && !isPhoneStation(this.rules.state, this.team, 'pilot');
  }

  /** Distingue les outils de la carte qui peuvent reprendre l'exercice courant. */
  private expectsPlacement(step: ScenarioStep, target: RemotePlacementTarget): boolean {
    if (!target) return false;
    if (target.kind !== 'tangible') return step.needs.some(need => need.event === 'remotePlaced' && need.value === target.kind);
    if (target.id === 1) return step.needs.some(need => need.value === 1 && (need.event === 'remotePlaced' || need.event === 'remoteMoved'));
    return (target.id === 2 || target.id === 3) && step.needs.some(need => need.event === 'remoteArc');
  }

  /** Restaure les préférences de la séance précédente au retour à l'accueil. */
  stop(): void {
    const { state } = this.rules;
    if (this.previousDevice) state.seatDevices[this.data.seat] = this.previousDevice;
    if (!this.data.ready) return;
    const player = state.seats[this.data.seat];
    if (this.previousAccessibility === undefined) delete player.accessible;
    else player.accessible = this.previousAccessibility;
    if (this.previousPlacement) state.tangiblePlacementMode = this.previousPlacement;
  }
}
