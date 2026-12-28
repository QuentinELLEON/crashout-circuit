/**
 * Affiche le stock, signale les ramassages et relie les commandes du copilote à sa place.
 * Liens : CopilotAction.ts, TangibleCards.ts, client-phone/main.ts.
 */
import type { Car, GameState, ItemKind, SeatId, Team } from '../../server/types.js';
import { PAD_LOCAL_COPILOT, POWER_BTN_LOCAL } from '../../server/layout.js';
import { playerTeam, TEAM_LABEL } from '../../client-shared/seatLabels.js';
import { mobileLesson } from '../../client-shared/tutorialLessons.js';
import { createControls } from '../../client-shared/controls.js';
import { drawPowerControl, drawRepairControl, powerInk, STATION_TEAM_COLOR } from '../../client-shared/ui/stationControls.js';
import { armedPickup } from '../../server/rules/armedPickup.js';
import { actionButton, holdButton } from '../ui/press.js';
import { GyroUpgrade } from '../ui/GyroUpgrade.js';
import type { PhoneSession } from '../session.js';
import { CopilotAction } from './CopilotAction.js';
import { stationButton } from './stationButton.js';
import { TangibleCards } from './TangibleCards.js';
import { requestVibration } from './pickupVibration.js';
import { AccessiblePlacement } from './placement/AccessiblePlacement.js';
import { copilotMenu } from './copilotMenu.js';
import { SlingshotPull } from './SlingshotPull.js';
import { ScenarioPanel } from '../ui/ScenarioPanel.js';

const ITEM_LABEL = { boost: 'Boost', slingshot: 'Lance-pierre', ink: 'Encre' } as const;
const PICKUP_ALERT_MS = 2_000;
const PICKUP_VIBRATION_MS = 150;
const POWER_LABEL = 'POWER · Armer le bonus';

export class CopilotScreen {
  readonly root = document.createElement('section');
  private readonly stock = document.createElement('p');
  private readonly pickupAlert = document.createElement('p');
  private readonly actionStatus = document.createElement('p');
  private readonly lesson = document.createElement('p');
  private readonly progress = document.createElement('progress');
  private readonly action = new CopilotAction(() => this.refresh());
  private readonly power;
  private readonly drawPower;
  private readonly repair;
  private readonly drawRepair;
  private readonly tangibles;
  private readonly placement;
  private readonly sling;
  private readonly menu;
  private readonly gyroSetup = new GyroUpgrade();
  private readonly scenario;
  private pickupTimeout: ReturnType<typeof setTimeout> | undefined;
  private visibleSince = -Infinity;
  private followingPickups = false;
  private lastPickupAt?: number;
  private repairHeld = false;

  constructor(private readonly session: PhoneSession, private readonly seat: SeatId) {
    this.root.className = 'copilot-screen';
    const team = playerTeam(seat);
    const controls = createControls(msg => session.send(msg));
    this.power = actionButton(POWER_LABEL, () => {
      const car = this.session.state?.cars[team];
      if (!car) return;
      if (car.itemArmed && !audienceBoostReady(car, session.sync.now()) && this.placement.resumeBonus()) return;
      const previousVersion = car.itemArmVersion;
      const previousCharges = car.audience?.boostExpiries.length ?? 0;
      const previousBoostUntil = car.boostUntil;
      const previousInk = car.heldItem === 'ink';
      this.action.run(() => controls.power(team), state => {
        const current = state.cars[team];
        return current.itemArmVersion > previousVersion || (previousInk && current.heldItem === null)
          || ((current.audience?.boostExpiries.length ?? 0) < previousCharges && current.boostUntil > previousBoostUntil);
      });
    }, 'power');
    this.drawPower = stationButton(this.power, POWER_BTN_LOCAL.r);
    this.power.setAttribute('aria-describedby', 'copilot-stock');
    this.repair = holdButton('Maintenir pour réparer', on => {
      this.repairHeld = on;
      session.send({ type: 'PadHold', on, team, role: 'copilot' });
    });
    this.drawRepair = stationButton(this.repair.button, PAD_LOCAL_COPILOT.r);
    this.stock.id = 'copilot-stock';
    this.stock.setAttribute('role', 'status');
    this.pickupAlert.className = 'pickup-alert';
    this.pickupAlert.setAttribute('role', 'status');
    this.actionStatus.className = 'copilot-action';
    this.actionStatus.setAttribute('role', 'status');
    this.lesson.setAttribute('role', 'status');
    this.lesson.className = 'tutorial-lesson';
    this.progress.className = 'copilot-repair-progress';
    this.progress.max = 1;
    this.progress.setAttribute('aria-label', 'Progression de la réparation');
    this.tangibles = new TangibleCards(session, seat, this.action);
    const buttons = document.createElement('div');
    buttons.className = 'copilot-controls';
    buttons.append(labeledControl(this.power, 'Bonus'), labeledControl(this.repair.button, 'Réparer'));
    const station = document.createElement('div'), stationHome = document.createElement('div');
    station.className = 'copilot-station';
    station.append(buttons, this.stock, this.pickupAlert, this.actionStatus, this.progress);
    stationHome.className = 'copilot-station-home';
    stationHome.append(station);
    this.scenario = new ScenarioPanel(team, 'copilot', msg => session.send(msg));
    const scenarioHome = document.createElement('div');
    scenarioHome.append(this.scenario.root);
    this.placement = new AccessiblePlacement(session, seat, station, stationHome, this.scenario.root, scenarioHome, this.action);
    this.sling = new SlingshotPull(session);
    this.menu = copilotMenu(this.placement.modeControl, this.gyroSetup.root, this.tangibles.root);
    const header = document.createElement('header');
    const title = document.createElement('h1');
    title.textContent = 'Copilote · ' + TEAM_LABEL[team];
    header.className = 'copilot-header';
    header.append(title, this.menu.screen.root);
    this.root.append(header, scenarioHome, this.lesson, this.sling.root, stationHome, this.placement.root);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.suspend);
  }

  /** Actualise les commandes et les retours sans perdre un appui maintenu. */
  update(state: GameState): void {
    const team = playerTeam(this.seat);
    const car = state.cars[team];
    const inRace = this.isActive() && state.phase === 'RACE';
    const tutorial = state.scenario?.guide;
    const step = state.scenario?.steps[state.scenario.step];
    const frozen = tutorial?.pausedAt !== undefined, guided = tutorial?.seat === this.seat;
    const canPlay = inRace && (!tutorial || !state.scenario?.finished);
    const canArm = canPlay && (!frozen || (guided && step?.startsWith('arm-')));
    const guidedRepair = guided && step === 'repair';
    const canRepair = canPlay && (!frozen || guidedRepair) && (!guidedRepair || car.disabled);
    this.action.update(state, canPlay);
    const armed = armedPickup(state);
    const now = this.session.sync.now();
    const audienceBoost = audienceBoostReady(car, now);
    const inkReady = car.heldItem === 'ink';
    const resumeBonus = !!state.seats[this.seat]?.accessible && armed?.team === team && !inkReady && !audienceBoost;
    const canUsePower = resumeBonus ? canPlay : canArm && (audienceBoost || inkReady || !!car.heldItem && !armed);
    const powerBlocked = !canUsePower || !!state.tangiblePlacement || this.action.waiting;
    this.power.disabled = powerBlocked;
    const powerLabel = resumeBonus ? 'POWER · Reprendre le bonus armé'
      : audienceBoost ? 'POWER · Activer le boost du public' : POWER_LABEL;
    if (this.power.getAttribute('aria-label') !== powerLabel) this.power.setAttribute('aria-label', powerLabel);
    const item = car.heldItem ? ITEM_LABEL[car.heldItem] : 'Réserve vide';
    const stock = car.itemArmed ? `${item} armé` : car.heldItem ? `${item} en stock` : item;
    const detail = state.phase === 'PAUSED' ? 'Partie en pause.'
      : state.tangiblePlacement?.seat === this.seat ? 'Posez l’objet sur la table avec deux doigts.'
      : state.tangiblePlacement ? 'Pose en cours.'
      : inkReady ? 'POWER éclabousse d’encre le pilote adverse.'
      : car.itemArmed ? this.armedHint(state, car)
      : armed && car.heldItem ? 'Un bonus adverse est déjà armé.' : '';
    const info = [stock, audienceBoost ? 'Boost du public prêt' : '', detail].filter(Boolean).join(' · ');
    if (info !== this.stock.textContent) this.stock.textContent = info;
    const actionStatus = this.action.waiting ? 'En attente de confirmation…' : '';
    if (actionStatus !== this.actionStatus.textContent) this.actionStatus.textContent = actionStatus;
    const lesson = mobileLesson(state, team, 'copilot');
    if (lesson !== this.lesson.textContent) this.lesson.textContent = lesson;
    this.lesson.hidden = !lesson;
    this.scenario.update(state);
    this.repair.button.disabled = !canRepair;
    if (!canRepair) this.repair.release();
    this.progress.value = state.repairProgress[team];
    this.drawButtons(state, team, powerBlocked, audienceBoost);
    if (!inRace) this.clearPickup();
    this.updatePickup(car.lastPickup, inRace);
    const classic = !state.seats[this.seat]?.accessible;
    const fork = state.hybridSlingshot;
    this.sling.update(classic, canPlay && !state.tangiblePlacement && car.itemArmed && car.heldItem === 'slingshot',
      fork?.team === team && fork.version === car.itemArmVersion ? fork : undefined);
    if (classic) this.gyroSetup.updateCopilot(this.session);
    else {
      this.gyroSetup.update('');
      this.menu.screen.close();
    }
    this.menu.objectsButton.hidden = !!tutorial;
    this.placement.update(state, this.isActive());
    this.tangibles.update(state, canPlay);
  }

  /** Indique les parcours disponibles pour le bonus déjà armé. */
  private armedHint(state: GameState, car: Car): string {
    if (state.seats[this.seat]?.accessible) return 'Utilisez le bonus sur la carte ou la table.';
    return car.heldItem === 'slingshot' ? '' : 'Réalisez le geste sur la table.';
  }

  /** Dessine les mêmes commandes que sur la table à partir des états de la place. */
  private drawButtons(state: GameState, team: Team, powerBlocked: boolean, audienceBoost: boolean): void {
    const car = state.cars[team], theme = state.theme, teamColor = STATION_TEAM_COLOR[team];
    const stocked = !!car.heldItem || audienceBoost, armed = !!car.heldItem && car.itemArmed;
    const ready = (audienceBoost || car.heldItem === 'ink') && !powerBlocked;
    const ink = powerInk(teamColor, stocked, armed || ready, powerBlocked);
    this.drawPower((ctx, disc) => drawPowerControl(ctx, disc, { theme, teamColor, ink, stocked, armed }));
    const held = this.repairHeld || state.repairPads[this.seat].held;
    this.drawRepair((ctx, disc) => drawRepairControl(ctx, disc, {
      theme, teamColor, held, disabledCar: car.disabled,
      partnerHeld: state.repairPads[`${team}-pilot`].held, progress: state.repairProgress[team],
    }));
  }

  /** Suit le dernier ramassage de l'équipe et initialise le suivi sans rejouer le stock existant. */
  private updatePickup(pickup: Car['lastPickup'], enabled: boolean): void {
    const changed = pickup && pickup.at !== this.lastPickupAt && pickup.at >= this.visibleSince;
    const shouldAlert = this.followingPickups && enabled && changed;
    this.lastPickupAt = pickup?.at;
    this.followingPickups = enabled;
    if (shouldAlert) this.showPickup(pickup.kind);
  }

  /** Signale le ramassage même si une pose Oz ou un bonus armé bloque POWER. */
  private showPickup(item: ItemKind): void {
    this.clearPickup();
    this.pickupAlert.textContent = `Bonus ramassé · ${ITEM_LABEL[item]}`;
    this.pickupTimeout = setTimeout(this.clearPickup, PICKUP_ALERT_MS);
    requestVibration(PICKUP_VIBRATION_MS);
  }

  /** Relâche la réparation et retire l'écran à la fin de la course. */
  close(): void {
    this.scenario.close();
    this.suspend();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.suspend);
    this.root.remove();
  }

  /** Vérifie la place confirmée et la visibilité courante du téléphone. */
  private isActive(): boolean {
    return this.session.canPlay && this.session.seat === this.seat && !document.hidden;
  }

  /** Efface l'alerte temporaire de ramassage. */
  private clearPickup = (): void => {
    clearTimeout(this.pickupTimeout);
    this.pickupTimeout = undefined;
    if (this.pickupAlert.textContent) this.pickupAlert.textContent = '';
  };

  /** Libère les commandes quand la page ou la partie est suspendue. */
  private suspend = (): void => {
    this.repair.release();
    this.sling.cancel();
    this.action.clear();
    this.clearPickup();
    this.followingPickups = false;
    this.menu.screen.close();
    this.placement.close();
  };

  /** Écarte les ramassages reçus en retard après la mise en arrière-plan. */
  private onVisibility = (): void => {
    if (!document.hidden) this.visibleSince = this.session.sync.now();
    this.refresh();
  };

  /** Redessine depuis le dernier état serveur. */
  private refresh = (): void => { if (this.session.state) this.update(this.session.state); };
}

/** Le boost du public est prioritaire lorsque POWER peut le déclencher. */
function audienceBoostReady(car: Car, now: number): boolean {
  return !!car.audience?.boostExpiries.length && !car.disabled && car.respawnUntil <= now && car.boostUntil <= now;
}

/** Ajoute le libellé sous le pictogramme hérité de la table. */
function labeledControl(button: HTMLButtonElement, text: string): HTMLElement {
  const item = document.createElement('div');
  const label = document.createElement('span');
  label.textContent = text;
  label.setAttribute('aria-hidden', 'true');
  item.className = 'copilot-control ' + (button.classList.contains('power') ? 'bonus-control' : 'repair-control');
  item.append(button, label);
  return item;
}
