/** Relie le volant et la réparation à la place du pilote. */
import { TEAM_LABEL } from '../../client-shared/seatLabels.js';
import { mobileLesson } from '../../client-shared/tutorialLessons.js';
import { createControls } from '../../client-shared/controls.js';
import type { GameState, Team } from '../../server/types.js';
import type { PhoneSession } from '../session.js';
import { ScreenMenu } from '../ui/ScreenMenu.js';
import { actionButton, holdButton } from '../ui/press.js';
import { driveSample, shouldSendInput, WHEEL, type SentInput } from './gyro.js';
import { steeringWheel, themeControl } from './pilotPanel.js';
import { SteerStrip } from './SteerStrip.js';
import { KeyboardDrive } from './KeyboardDrive.js';
import { PilotViewport } from './views/PilotViewport.js';
import { ScenarioPanel } from '../ui/ScenarioPanel.js';
import { WheelSensor, type WheelStatus } from './wheelSensor.js';

type LandscapeLock = ScreenOrientation & { lock?: (mode: 'landscape') => Promise<void> };

const wheelHints: Record<WheelStatus, string> = {
  inactive: '',
  permission: 'Autorise le capteur dans le navigateur.',
  waiting: 'Tiens le téléphone comme un volant.',
  calibrating: 'Garde le volant droit pendant la calibration.',
  ready: 'Incline le téléphone pour tourner.',
  missing: 'Capteur indisponible. Réessaie en tenant le téléphone comme un volant.',
  denied: 'Autorise le capteur dans le navigateur pour reprendre la conduite.',
  http: 'Ouvre le lien HTTPS de la séance pour activer le volant.',
};

export class PilotScreen {
  readonly root = document.createElement('section');
  private readonly landscape = matchMedia('(orientation: landscape)');
  private readonly wheel = new WheelSensor(() => this.landscape.matches);
  private readonly viewport: PilotViewport;
  private readonly keyboard: KeyboardDrive | null;
  private readonly steer;
  private readonly sensor;
  private readonly fullscreen;
  private readonly calibrate;
  private readonly mode;
  private readonly inputChoice;
  private readonly secureLink = document.createElement('a');
  private readonly quit;
  private control: 'gyro' | 'touch';
  private readonly start;
  private readonly pedal;
  private readonly left;
  private readonly right;
  private readonly strip = new SteerStrip();
  private readonly wheelGraphic = steeringWheel();
  private readonly theme;
  private readonly settings: ScreenMenu;
  private readonly repair;
  private readonly title = document.createElement('h1');
  private readonly phase = document.createElement('p');
  private readonly hint = document.createElement('p');
  private readonly scenario: ScenarioPanel;
  private readonly timer: number;
  private state: GameState | null = null;
  private driving = false;
  private pedalHeld = false;
  private wheelAngle = 0;
  private leftHeld = false;
  private rightHeld = false;
  private closed = false;
  private wakeLock: WakeLockSentinel | null = null;
  private wakePending = false;
  private orientationLocked = false;
  private ownsFullscreen = false;
  private last: SentInput = { time: -Infinity, steer: 0, throttle: 0 };

  constructor(private readonly session: PhoneSession, private readonly team: Team, private solo: boolean, keyboard = false) {
    this.root.className = 'pilot-screen';
    const source = new URLSearchParams(location.search).get('input');
    const gyroscope = source === 'gyro' || solo && source !== 'touch';
    this.control = gyroscope && !keyboard && isSecureContext ? 'gyro' : 'touch';
    this.keyboard = keyboard ? new KeyboardDrive(this.release) : null;
    this.viewport = new PilotViewport(team, () => session.sync.now(), solo);
    this.steer = createControls(msg => this.session.send(msg)).steer;
    this.sensor = actionButton('Activer le volant', this.activate, 'primary');
    this.fullscreen = actionButton('Plein écran', () => { void this.lockLandscape(true); });
    this.calibrate = actionButton('Calibrer', this.wheel.calibrate);
    this.mode = actionButton('AUTO / PÉDALE', () => this.session.send({ type: 'ToggleDriveMode', team }));
    this.inputChoice = actionButton('', () => {
      this.release();
      this.control = this.control === 'touch' ? 'gyro' : 'touch';
      const url = new URL(location.href);
      url.searchParams.set('input', this.control);
      history.replaceState(null, '', url);
      if (this.control === 'gyro' && this.wheel.status !== 'ready') this.activate();
      this.settings.close();
      this.tick();
    });
    this.start = actionButton('Lancer la course', () => this.session.send({ type: 'StartSolo' }), 'solo-start');
    this.pedal = holdButton('Accélérer', held => { this.pedalHeld = held; });
    this.left = holdButton('← Gauche', held => { this.leftHeld = held; });
    this.right = holdButton('Droite →', held => { this.rightHeld = held; });
    this.theme = themeControl(theme => this.session.send({ type: 'SetTheme', theme }));
    this.repair = holdButton('Réparer', on => this.session.send({ type: 'PadHold', team, role: 'pilot', on }));
    if (solo) this.repair.button.title = 'La réparation se fait à deux en équipe.';
    this.phase.setAttribute('role', 'status');
    this.hint.setAttribute('role', 'status');
    this.phase.className = 'pilot-phase';
    this.hint.className = 'pilot-hint';
    this.left.button.classList.add('pilot-left');
    this.right.button.classList.add('pilot-right');
    this.pedal.button.classList.add('pilot-throttle');
    this.repair.button.classList.add('pilot-repair');
    this.quit = actionButton(solo ? 'Quitter l’essai' : 'Changer de place', () => this.session.leave());
    this.secureLink.textContent = 'Activer le gyroscope en HTTPS';
    this.secureLink.className = 'menu-link';
    this.secureLink.rel = 'noreferrer';
    this.settings = new ScreenMenu(this.inputChoice, this.secureLink, this.viewport.tableMode, this.mode, this.fullscreen, this.calibrate, this.theme, this.quit);
    this.viewport.tableMode.addEventListener('click', () => { this.settings.close(); this.tick(); });
    const actions = document.createElement('div');
    actions.className = 'pilot-actions';
    actions.append(this.settings.root);
    const instructions = document.createElement('div');
    instructions.className = 'pilot-instructions';
    this.title.textContent = solo ? 'Pilote solo' : 'Pilote · ' + TEAM_LABEL[team];
    this.scenario = new ScenarioPanel(team, 'pilot', msg => this.session.send(msg));
    instructions.append(this.title, this.scenario.root, this.phase, this.hint, this.sensor, this.start);
    this.root.append(this.strip.root, this.viewport.root, this.wheelGraphic, actions, instructions, this.left.button,
      this.right.button, this.pedal.button, this.repair.button);
    if (!this.keyboard) this.wheel.start();
    this.timer = window.setInterval(this.tick, WHEEL.pollMs);
    this.landscape.addEventListener('change', this.onRotation);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.release);
    void this.keepAwake();
  }

  /** Actualise la phase et les commandes sans remplacer les boutons maintenus. */
  update(state: GameState): void {
    if (this.solo !== state.soloTest) {
      this.solo = state.soloTest;
      this.title.textContent = this.solo ? 'Pilote solo' : 'Pilote · ' + TEAM_LABEL[this.team];
      this.quit.textContent = this.solo ? 'Quitter l’essai' : 'Changer de place';
      this.repair.button.title = this.solo ? 'La réparation se fait à deux en équipe.' : '';
    }
    this.state = state;
    this.secureLink.hidden = !this.session.gyroUrl || Boolean(this.keyboard);
    if (this.session.gyroUrl) this.secureLink.href = this.session.secureJoinUrl;
    this.quit.hidden = !this.solo && !['LOBBY', 'SETUP', 'MAP', 'READY'].includes(state.phase);
    this.root.classList.toggle('has-track', Boolean(state.track));
    this.root.classList.toggle('portrait', !this.keyboard && !this.landscape.matches);
    this.theme.hidden = !this.solo || !state.developerTools;
    const themeSelect = this.theme.querySelector('select')!;
    if (themeSelect.value !== state.theme) themeSelect.value = state.theme;
    this.viewport.update(state, this.session.stateTime);
    const car = state.cars[this.team];
    const remaining = Math.max(0, Math.ceil((state.sessionStartAt - this.session.sync.now()) / 1000));
    const startLabel = state.phase === 'LOBBY' ? 'Lancer la course' : 'Recommencer';
    if (this.start.textContent !== startLabel) this.start.textContent = startLabel;
    const tutorial = state.tutorial;
    const identifying = tutorial?.steps[tutorial.teams[this.team].step] === 'identify';
    const lesson = mobileLesson(state, this.team, 'pilot');
    const phase = state.phase === 'PAUSED' ? 'Course en pause sur la table.'
      : state.phase === 'RESULT' ? this.resultLabel(state.winner)
      : state.phase !== 'RACE' ? this.solo ? 'Prêt pour le départ' : 'En attente du départ sur la table'
      : lesson ? lesson
      : identifying ? 'Maintiens Réparer pour confirmer ton poste.'
      : car.disabled ? this.solo ? 'Sortie de piste. Tu peux recommencer.' : 'Voiture en panne. Répare avec ton copilote.'
      : remaining ? `Départ dans ${remaining}…` : '';
    // En scénario, une seule consigne minimale et une seule alerte : le panneau remplace le texte d'état habituel.
    const status = this.scenario.update(state) ? '' : phase;
    if (this.phase.textContent !== status) this.phase.textContent = status;
    this.tick();
  }

  /** Affiche une issue lisible indépendamment de la couleur du pilote. */
  private resultLabel(winner: GameState['winner']): string {
    if (winner === 'draw') return 'Course terminée · Égalité';
    return winner ? `Victoire · Équipe ${TEAM_LABEL[winner]}` : 'Course terminée';
  }

  /** Libère le volant et les ressources du navigateur en quittant ce poste. */
  close(): void {
    this.release();
    this.closed = true;
    this.settings.close();
    clearInterval(this.timer);
    this.landscape.removeEventListener('change', this.onRotation);
    this.keyboard?.close();
    this.strip.release();
    this.wheel.close();
    this.viewport.close();
    this.scenario.close();
    if (this.orientationLocked) screen.orientation?.unlock?.();
    if (this.ownsFullscreen && document.fullscreenElement === document.documentElement) {
      void document.exitFullscreen().catch(() => {});
    }
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.release);
    void this.wakeLock?.release().catch(() => {});
  }

  /** Autorise le volant tactile en portrait lorsque le circuit est suivi sur la table. */
  private tick = (): void => {
    const state = this.state;
    if (!state) return;
    const now = performance.now();
    const pedal = this.usesPedal;
    const sensor = this.keyboard ? this.keyboard.read() : !this.canDriveInOrientation ? null
      : this.control === 'gyro' ? this.wheel.read(now) : this.strip.read();
    const ready = sensor !== null && this.session.canPlay && !document.hidden;
    const racing = ready && state.phase === 'RACE' && state.scenario?.guide?.pausedAt === undefined;
    const driving = racing && !state.cars[this.team].disabled && state.sessionStartAt <= this.session.sync.now();
    if (!driving && this.driving) this.releaseDrive();
    this.driving = driving;
    this.refreshControls(ready, racing);
    const manual = Number(this.rightHeld) - Number(this.leftHeld);
    const input = driveSample({ steer: this.leftHeld || this.rightHeld ? manual : sensor?.steer ?? 0, throttle: sensor?.throttle ?? 0 }, pedal, this.pedalHeld);
    this.viewport.steering = driving ? input.steer : 0;
    const angle = ready ? Math.round(Math.sign(input.steer) * Math.abs(input.steer) ** (1 / WHEEL.steerExponent) * 58) : 0;
    if (angle !== this.wheelAngle) {
      this.wheelAngle = angle;
      this.wheelGraphic.style.setProperty('--steer', angle + 'deg');
    }
    if (!driving) return;
    if (!shouldSendInput(now, input, this.last)) return;
    this.steer(this.team, input.steer, input.throttle);
    this.last = { ...input, time: now };
  };

  private get usesPedal(): boolean {
    return (this.keyboard !== null || this.control === 'touch') && this.state?.driveMode[this.team] === 'pedal';
  }

  private get canDriveInOrientation(): boolean {
    return this.landscape.matches || (this.control === 'touch' && this.viewport.tableFocused);
  }

  /** Présente le blocage en portrait ou sans capteur et les commandes disponibles en paysage. */
  private refreshControls(ready: boolean, racing: boolean): void {
    const status = this.wheel.status;
    const landscape = this.landscape.matches;
    const touch = this.control === 'touch';
    const sideControls = this.solo && this.keyboard !== null;
    const calibrating = status === 'calibrating' || status === 'waiting';
    const pedal = this.usesPedal;
    const state = this.state;
    const waitingForRepair = state?.phase === 'RACE' && state.cars[this.team].disabled;
    const hint = waitingForRepair || state?.phase === 'PAUSED' || state?.phase === 'RESULT' ? ''
      : this.keyboard ? '← / → pour tourner. ↑ en mode pédale.' : !this.canDriveInOrientation && status !== 'http'
      ? 'Tourne ton téléphone en paysage.'
      : this.driving ? '' : touch || pedal ? touch ? 'Glisse le pouce sur la bande pour tourner.' : 'Incline le téléphone pour tourner.' : wheelHints[status];
    const sensorLabel = status === 'inactive' ? 'Activer le volant' : 'Réessayer le capteur';
    const modeLabel = pedal ? 'Mode pédale' : 'Avance auto';
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
    if (this.sensor.textContent !== sensorLabel) this.sensor.textContent = sensorLabel;
    if (this.mode.textContent !== modeLabel) this.mode.textContent = modeLabel;
    this.strip.root.hidden = !touch || Boolean(this.keyboard) || !this.canDriveInOrientation;
    this.viewport.root.hidden = !this.state?.track || (!this.keyboard && !this.canDriveInOrientation);
    this.inputChoice.hidden = Boolean(this.keyboard) || !isSecureContext;
    const label = touch ? 'Passer au gyroscope' : 'Passer au joystick';
    this.mode.hidden = !touch && !this.keyboard;
    if (this.inputChoice.textContent !== label) this.inputChoice.textContent = label;
    this.sensor.hidden = touch || !!this.keyboard || status === 'ready' || status === 'http' || calibrating || (pedal && this.driving);
    this.sensor.disabled = status === 'permission';
    this.fullscreen.hidden = !document.fullscreenEnabled;
    this.calibrate.hidden = touch || !!this.keyboard || !landscape || status !== 'ready';
    this.start.hidden = !this.solo || this.state?.phase === 'RACE' && !this.state.cars[this.team].disabled;
    this.start.disabled = !ready;
    this.mode.disabled = !this.session.canPlay || (!this.solo && this.state?.phase !== 'RACE' && this.state?.phase !== 'SETUP');
    this.wheelGraphic.hidden = !this.state?.track || (!landscape && !this.keyboard);
    const preview = this.solo && this.keyboard !== null && Boolean(this.state?.track);
    this.left.button.hidden = this.right.button.hidden = !preview && (!sideControls || !landscape || !racing);
    this.left.button.disabled = this.right.button.disabled = preview || !this.driving;
    if (!sideControls) { this.left.release(); this.right.release(); }
    const scenario = this.state?.scenario, guide = scenario?.guide;
    const guidedRepair = guide?.seat === `${this.team}-copilot` && scenario?.steps[scenario.step] === 'repair';
    const canRepair = !this.solo && this.session.canPlay && this.state?.phase === 'RACE' && !document.hidden
      && (guide?.pausedAt === undefined || guidedRepair);
    if (!canRepair) this.repair.release();
    this.repair.button.disabled = !canRepair;
    const car = this.state?.cars[this.team];
    const needsRepair = car && (car.disabled || car.hp < (this.state?.params.hpMax ?? 100));
    this.repair.button.hidden = !this.state?.track || !preview && (!!this.solo || !needsRepair && !this.state.tutorial);
    const source = this.keyboard ? 'keyboard' : this.control;
    if (this.root.dataset.control !== source) this.root.dataset.control = source;
    if (!pedal) this.pedal.release();
    this.pedal.button.hidden = !preview && (!pedal || !racing);
    this.pedal.button.disabled = preview || !this.driving;
  }

  /** Demande la permission dans le geste utilisateur et tente le verrouillage en paysage. */
  private activate = (): void => {
    void this.wheel.activate();
    void this.lockLandscape();
    void this.keepAwake();
    this.tick();
  };

  /** Profite du verrouillage natif lorsqu'il est disponible. */
  private async lockLandscape(fullscreen = false): Promise<void> {
    const orientation = screen.orientation as LandscapeLock | undefined;
    try {
      if (fullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        if (this.closed) {
          await document.exitFullscreen();
          return;
        }
        this.ownsFullscreen = true;
      }
      if (!this.keyboard && orientation?.lock) {
        await orientation.lock('landscape');
        if (this.closed) orientation.unlock();
        else this.orientationLocked = true;
      }
      this.settings.close();
    } catch {
      // Le navigateur peut demander une rotation manuelle.
    }
  }

  /** Neutralise les commandes et reprend la calibration dans la nouvelle orientation. */
  private onRotation = (): void => {
    this.release();
    this.wheel.calibrate();
    if (this.state) this.update(this.state);
  };

  /** Neutralise les entrées de conduite même si un bouton était encore maintenu. */
  private releaseDrive(): void {
    const wasDriving = this.driving;
    this.driving = false;
    this.pedal.release();
    this.strip.release();
    this.left.release();
    this.right.release();
    if (wasDriving) this.steer(this.team, 0, 0);
    this.last = { time: -Infinity, steer: 0, throttle: 0 };
  }

  /** Relâche également le bouton de réparation lorsque l'écran quitte le premier plan. */
  private release = (): void => {
    this.releaseDrive();
    this.repair.release();
  };

  /** Recalibre au retour au jeu et renouvelle la demande de maintien de l'écran. */
  private onVisibility = (): void => {
    if (document.hidden) this.release();
    else {
      this.wheel.calibrate();
      void this.keepAwake();
    }
    if (this.state) this.update(this.state);
  };

  /** Garde l'écran allumé si le navigateur l'autorise. */
  private async keepAwake(): Promise<void> {
    if (!navigator.wakeLock || this.closed || document.hidden || this.wakePending || this.wakeLock?.released === false) return;
    this.wakePending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (this.closed || document.hidden) await lock.release();
      else this.wakeLock = lock;
    } catch {
      // La conduite reste disponible avec la veille normale du navigateur.
    } finally {
      this.wakePending = false;
    }
  }
}
