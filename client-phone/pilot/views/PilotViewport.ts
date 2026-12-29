/** Anime le circuit sur le téléphone et affiche l'état du pilote. */
import type { GameState, Team } from '../../../server/types.js';
import { actionButton } from '../../ui/press.js';
import { PeripheralView } from './PeripheralView.js';
import { RaceFrames } from '../../../client-shared/raceMap/raceFrames.js';
import { SceneSlot } from '../../../client-shared/race3d/SceneSlot.js';
import { InkOverlay } from '../../../client-shared/inkOverlay.js';
import { requestVibration } from '../../copilot/pickupVibration.js';
import { driftScenario } from '../../../server/protocol/pilotDrift.js';
import { PilotDriftCue } from './PilotDriftCue.js';

type PilotView = 'map' | 'cockpit' | 'chase' | 'table';
const nextView: Record<PilotView, PilotView> = { map: 'cockpit', cockpit: 'chase', chase: 'map', table: 'map' };
const viewLabel: Record<PilotView, string> = { map: 'Périphérique', cockpit: 'Cockpit', chase: 'Poursuite', table: 'Vue table' };
const bonusLabel = { boost: 'Boost', slingshot: 'Lance-pierre', ink: 'Poulpe' } as const;

export class PilotViewport {
  steering = 0;
  get tableFocused(): boolean { return this.mode === 'table'; }
  readonly tableMode = actionButton('Regarder la table', () => this.switchView(this.mode === 'table' ? 'map' : 'table'));
  readonly root = document.createElement('section');
  private readonly canvas = document.createElement('canvas');
  private readonly context = this.canvas.getContext('2d')!;
  private readonly scene = new SceneSlot(reason => {
    this.switchView('map');
    this.view.disabled = true;
    this.view.textContent = reason === 'module' ? 'Vue 2D · Moteur 3D introuvable' : 'Vue 2D · Rendu 3D indisponible';
  }, true);
  private readonly view = actionButton('Vue · Périphérique', () => this.switchView(nextView[this.mode]));
  private mode: PilotView = 'map';
  private readonly mapOptions = document.createElement('div');
  private readonly info = document.createElement('div');
  private readonly cameraGroup = document.createElement('div');
  private readonly hp = document.createElement('progress');
  private readonly bonus = document.createElement('div');
  private readonly turbo = document.createElement('div');
  private readonly tableHint = document.createElement('p');
  private readonly drift = new PilotDriftCue();
  private readonly speedCue = document.createElement('div');
  private readonly status = document.createElement('p');
  private readonly interference = document.createElement('div');
  private readonly ink = new InkOverlay();
  private readonly frames = new RaceFrames();
  private readonly peripheral = new PeripheralView();
  private raf = 0;
  private state: GameState | null = null;
  private boostEnd: number | undefined;
  private beforePractice: PilotView | null = null;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly team: Team, private readonly now: () => number, solo = false) {
    this.root.className = 'pilot-viewport';
    this.canvas.setAttribute('aria-label', 'Circuit vu de dessus');
    const framing = actionButton('Circuit entier', () => {
      this.peripheral.whole = !this.peripheral.whole;
      framing.setAttribute('aria-pressed', String(this.peripheral.whole));
      heading.disabled = this.peripheral.whole;
    });
    const heading = actionButton('Cap en haut', () => {
      this.peripheral.headingUp = !this.peripheral.headingUp;
      heading.setAttribute('aria-pressed', String(this.peripheral.headingUp));
    });
    for (const button of [framing, heading]) button.setAttribute('aria-pressed', 'false');
    this.mapOptions.className = 'view-controls';
    this.mapOptions.append(framing, heading);
    this.info.className = 'pilot-race-info';
    this.hp.setAttribute('aria-label', 'Santé de la voiture');
    this.status.className = 'detail';
    this.status.setAttribute('role', 'status');
    this.turbo.className = 'pilot-turbo';
    this.turbo.hidden = true;
    this.tableHint.className = 'pilot-table-hint';
    this.speedCue.className = 'pilot-speed-cue';
    this.speedCue.setAttribute('aria-hidden', 'true');
    this.speedCue.hidden = true;
    const hud = document.createElement('div');
    hud.className = 'pilot-hud';
    hud.append(this.info, this.hp, this.turbo, this.bonus);
    this.cameraGroup.className = 'pilot-camera';
    this.view.setAttribute('aria-live', 'polite');
    this.cameraGroup.append(this.view, this.mapOptions);
    this.status.classList.add('pilot-race-status');
    this.interference.className = 'pilot-interference';
    this.interference.hidden = true;
    this.interference.setAttribute('aria-hidden', 'true');
    this.root.append(this.canvas, this.scene.canvas, this.speedCue, this.interference, hud, this.tableHint, this.cameraGroup, this.status, this.drift.root);
    let saved: string | null = null;
    try { saved = sessionStorage.getItem('crashout-pilot-view'); } catch { /* Préférence facultative. */ }
    this.switchView(saved === 'map' || saved === 'chase' || saved === 'cockpit' || saved === 'table' ? saved : solo ? 'cockpit' : 'map');
    this.raf = requestAnimationFrame(this.draw);
  }

  /** Prend en compte une mise à jour du serveur sans remplacer le canvas. */
  update(state: GameState, t: number): void {
    const wasRacing = this.state?.phase === 'RACE' && this.state.scenario?.guide?.pausedAt === undefined;
    this.state = state;
    const practice = this.team === 'A' && driftScenario(state);
    this.root.toggleAttribute('data-drift-exercise', practice);
    if (practice && state.track && this.beforePractice === null) {
      this.beforePractice = this.mode;
      this.switchView('table', false);
    } else if (!practice && this.beforePractice !== null) {
      if (this.mode === 'table') this.switchView(this.beforePractice, false);
      this.beforePractice = null;
    }
    this.tableHint.hidden = this.mode !== 'table' || practice;
    this.frames.update(state, t);
    const car = state.cars[this.team];
    const tableHint = state.soloTest || state.tutorial || state.scenario
      ? 'Suis ta voiture sur la table.'
      : 'Drift sur la table : glisse depuis ta voiture, garde le doigt posé et tourne au téléphone.';
    if (this.tableHint.textContent !== tableHint) this.tableHint.textContent = tableHint;
    if (this.hp.max !== state.params.hpMax) this.hp.max = state.params.hpMax;
    if (this.hp.value !== car.hp) this.hp.value = car.hp;
    const info = `Tour ${Math.min(car.lap + 1, state.params.lapsToWin)}/${state.params.lapsToWin} · Vie ${Math.ceil(car.hp)}/${state.params.hpMax}`;
    if (this.info.textContent !== info) this.info.textContent = info;
    const bonus = car.heldItem ? `${bonusLabel[car.heldItem]} · ${car.itemArmed ? 'armé' : 'en stock'}` : '';
    this.bonus.hidden = !bonus;
    if (this.bonus.textContent !== bonus) this.bonus.textContent = bonus;
    const fired = this.boostEnd !== undefined && car.boostUntil > this.boostEnd && car.boostUntil > this.now();
    if (fired && wasRacing && state.phase === 'RACE' && !document.hidden && !this.reducedMotion.matches) requestVibration(45);
    this.boostEnd = car.boostUntil;
  }

  /** Interrompt la boucle de dessin à la fermeture de l'écran. */
  close(): void {
    cancelAnimationFrame(this.raf);
    this.ink.close();
    this.scene.close();
  }

  private switchView(mode: PilotView, save = true): void {
    this.mode = mode;
    this.root.dataset.camera = mode;
    this.view.textContent = viewLabel[mode];
    this.view.setAttribute('aria-label', mode === 'table' ? 'Rétablir la vue du circuit sur le téléphone' : `Changer de caméra (vue ${viewLabel[mode]})`);
    this.mapOptions.hidden = mode !== 'map';
    this.tableHint.hidden = mode !== 'table' || !!this.state && driftScenario(this.state);
    this.tableMode.setAttribute('aria-pressed', String(mode === 'table'));
    this.tableMode.textContent = mode === 'table' ? 'Afficher le circuit sur le téléphone' : 'Regarder la table';
    if (mode === 'map' || mode === 'table') this.scene.hide();
    if (save) {
      try { sessionStorage.setItem('crashout-pilot-view', mode); } catch { /* Préférence facultative. */ }
    }
  }

  /** Calcule la taille du canvas et dessine un état intermédiaire. */
  private draw = (): void => {
    this.raf = requestAnimationFrame(this.draw);
    if (!this.state?.track || this.root.hidden || document.hidden) { this.ink.update(0, 0, false); return; }
    const now = this.state.phase === 'PAUSED' ? this.state.pausedAt : this.state.scenario?.guide?.pausedAt ?? this.now();
    const car = this.state.cars[this.team], inkUntil = car.inkUntil;
    const racing = this.state.phase === 'RACE' || this.state.phase === 'PAUSED';
    const obscured = racing && inkUntil > now;
    const boosted = racing && !car.disabled && car.boostUntil > now;
    this.drift.update(this.state, this.team, now);
    this.speedCue.hidden = !boosted || obscured || this.mode === 'table' || this.reducedMotion.matches;
    const boostLabel = car.boostFrom === 'drift' ? 'Relance drift' : 'Turbo';
    if (this.turbo.textContent !== boostLabel) this.turbo.textContent = boostLabel;
    this.turbo.hidden = !boosted || car.boostFrom === 'drift';
    this.ink.update(inkUntil, now, obscured);
    this.root.classList.toggle('pilot-inked', obscured);
    if (obscured) {
      this.canvas.hidden = true;
      this.scene.hide();
      this.interference.hidden = true;
      this.updateStatus(now, true);
      return;
    }
    const effects = this.state.cars[this.team].audience;
    this.interference.hidden = this.state.phase !== 'RACE' || (effects?.blurUntil ?? 0) <= now;
    if (this.mode === 'table') {
      this.canvas.hidden = true;
      this.updateStatus(now, false);
      return;
    }
    const poses = this.reducedMotion.matches ? this.state.cars : this.frames.poses(now);
    this.canvas.hidden = this.mode !== 'map'
      && this.scene.draw(this.state, poses, this.mode, this.team, now, this.reducedMotion.matches, this.steering);
    if (!this.canvas.hidden) this.drawMap(now, poses);
    this.updateStatus(now, false);
  };

  private drawMap(now: number, poses: ReturnType<RaceFrames['poses']>): void {
    if (!this.state) return;
    const ratio = Math.min(2, window.devicePixelRatio);
    const w = Math.round(this.canvas.clientWidth * ratio), h = Math.round(this.canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.peripheral.draw(this.context, w, h, this.state, poses, this.team, now);
  }

  private updateStatus(now: number, obscured: boolean): void {
    if (!this.state) return;
    const car = this.state.cars[this.team];
    const status = this.state.phase !== 'RACE' ? ''
      : car.respawnUntil > now ? `Reprise dans ${Math.ceil((car.respawnUntil - now) / 1000)} s`
      : this.state.repairProgress[this.team] > 0 ? 'Réparation en cours' : '';
    const effect = car.audience;
    const audience = !this.interference.hidden ? 'Brouillage du public'
      : effect?.challenge === 'clean' ? 'Défi du public · secteur sans choc'
      : effect?.challenge === 'hit' ? 'Défi du public · manqué'
      : effect?.blurPending ? 'Brouillage au prochain repère'
      : effect?.challenges ? 'Défi du public au prochain secteur' : '';
    const message = obscured ? 'Poulpe · Suis ta voiture sur la table' : status || audience;
    if (this.status.textContent !== message) this.status.textContent = message;
  }
}
