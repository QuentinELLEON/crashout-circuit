/**
 * Gère l'option de place, les intentions sur la carte et les confirmations du serveur.
 * Liens : PlacementMap.ts, PlacementControls.ts, TiltAim.ts.
 */
import type { GameState, RemotePlacementTarget, SeatId } from '../../../server/types.js';
import { armedPickup } from '../../../server/rules/armedPickup.js';
import { playerTeam } from '../../../client-shared/seatLabels.js';
import { BOOST_MIN_WIDTH, remoteBoostWidth } from '../../../server/track/boostGeometry.js';
import { prepareRemotePlacement } from '../../../server/rules/gameplay/remotePlacementGeometry.js';
import { actionButton } from '../../ui/press.js';
import { GyroUpgrade } from '../../ui/GyroUpgrade.js';
import { Landscape } from '../../ui/Landscape.js';
import { ScreenMenu } from '../../ui/ScreenMenu.js';
import type { PhoneSession } from '../../session.js';
import { PlacementMap, type MapGesture } from './PlacementMap.js';
import { PlacementControls, type PlacementTool } from './PlacementControls.js';
import { pointAlong, touchedTangible, trackPercent, transverseAngle, wrapDegrees } from './placementInput.js';
import type { CopilotAction } from '../CopilotAction.js';
import { TiltAim } from './TiltAim.js';
import { aimBearing, PlacementGesture } from './PlacementGesture.js';
import { composePlacementDialog } from './placementDialog.js';
import { describePreview, REASONS } from './placementStatus.js';

export class AccessiblePlacement {
  readonly root = document.createElement('section');
  readonly modeControl = document.createElement('label');
  private readonly toggle = document.createElement('input');
  private readonly dialog = document.createElement('dialog');
  private readonly preview = document.createElement('p');
  private readonly response = document.createElement('p');
  private readonly map = new PlacementMap(event => this.onGesture(event), () => this.refresh());
  private readonly tilt = new TiltAim(() => this.onTilt());
  private readonly gesture = new PlacementGesture(this.tilt);
  private readonly landscape = new Landscape();
  private readonly guide: HTMLElement;
  private readonly gyroSetup = new GyroUpgrade(() => {
    this.dialog.removeEventListener('click', this.enterLandscapeFromPlay);
    this.landscape.leave();
  });
  private readonly settings = new ScreenMenu(this.gyroSetup.root);
  private readonly exit = actionButton('Mode classique', () => this.exitMap());
  private readonly confirm = actionButton('Confirmer', () => this.submit(), 'primary placement-confirm');
  private readonly cancel = actionButton('Annuler l’aperçu', () => this.clearDraft());
  private readonly controls = new PlacementControls({
    choose: tool => this.choose(tool),
    along: percent => this.pickAlong(percent, 0),
    offset: delta => this.pickAlong(this.along, this.lateral + delta),
    rotate: delta => {
      if (this.draft) this.edit({ ...this.draft, angle: wrapDegrees(this.draft.angle + delta) });
    },
    power: power => { if (this.draft?.kind === 'slingshot') this.edit({ ...this.draft, power }); },
    width: step => this.adjustBoostWidth(step),
    zoom: step => this.map.zoomBy(step, this.draft?.pos),
    tilt: () => void this.tilt.enable(),
    openSettings: () => this.settings.open(),
  });
  private state: GameState | null = null;
  private enabled = false;
  private draft: RemotePlacementTarget | null = null;
  private pending: { id: number; target: RemotePlacementTarget; restoreFocus: boolean } | null = null;
  private along = 0;
  private lateral = 0;
  private selectedArm?: string;

  constructor(private readonly session: PhoneSession, private readonly seat: SeatId,
    private readonly station: HTMLElement, private readonly stationHome: HTMLElement,
    private readonly scenario: HTMLElement, private readonly scenarioHome: HTMLElement, private readonly action: CopilotAction) {
    this.root.className = 'accessible-placement';
    this.toggle.type = 'checkbox';
    this.toggle.setAttribute('role', 'switch');
    this.toggle.addEventListener('change', () => {
      if (this.toggle.checked) this.landscape.enter();
      this.session.send({ type: 'SetAccessibility', on: this.toggle.checked });
    });
    this.modeControl.className = 'accessibility-switch';
    this.modeControl.append(this.toggle, 'Mode accessibilité');
    this.dialog.className = 'placement-dialog';
    this.dialog.setAttribute('aria-labelledby', 'placement-title');
    this.dialog.addEventListener('cancel', event => {
      if (event.target !== this.dialog) return;
      event.preventDefault();
      this.exitMap();
    });
    this.dialog.addEventListener('close', () => {
      if (this.dialog.open) return;
      this.stationHome.append(this.station);
      this.scenarioHome.append(this.scenario);
      this.controls.precision.open = false;
      this.clearDraft();
    });
    this.preview.setAttribute('role', 'status');
    this.response.setAttribute('role', 'status');
    this.controls.precision.addEventListener('toggle', () => this.refresh());
    this.settings.onOpen(() => this.map.cancel());
    const rotate = actionButton('Tournez le téléphone en paysage', this.landscape.enter, 'placement-rotate');
    this.guide = composePlacementDialog(this.dialog, this.settings.root, this.exit,
      this.map.canvas, this.preview, this.response, this.controls, rotate, [this.confirm, this.cancel]);
    this.root.append(this.dialog);
  }

  /** Synchronise l'option de place et les contrôles avec la course et la connexion. */
  update(state: GameState, connected: boolean): void {
    this.state = state;
    const accessible = state.seats[this.seat]?.accessible === true;
    const show = connected && accessible && !!state.track && (state.phase === 'RACE' || state.phase === 'PAUSED');
    const guided = state.scenario?.guide?.seat === this.seat;
    this.enabled = show && state.phase === 'RACE' && !(state.scenario?.guide && state.scenario.finished);
    this.toggle.checked = accessible;
    this.toggle.disabled = !connected;
    this.modeControl.hidden = guided;
    this.exit.disabled = !connected;
    this.exit.hidden = guided;
    this.gyroSetup.updateCopilot(this.session);
    if ((!accessible || !state.track) && this.dialog.open) this.close();
    else if (show && !this.dialog.open) this.showMap();
    if (!this.enabled) {
      this.map.cancel();
      this.tilt.stop();
    }
    this.receiveResult();
    this.syncArmedBonus();
    this.refresh();
  }

  /** Ferme la carte et libère les événements de contact et d'orientation. */
  close(): void {
    this.map.cancel();
    this.tilt.stop();
    this.settings.close();
    this.landscape.leave();
    this.dialog.removeEventListener('click', this.enterLandscapeFromPlay);
    this.selectedArm = undefined;
    if (this.dialog.open) this.dialog.close();
  }

  /** Affiche la carte dès que le serveur confirme l'accessibilité pour cette course. */
  private showMap(): void {
    this.dialog.append(this.station);
    this.guide.prepend(this.scenario);
    this.dialog.showModal();
    this.dialog.addEventListener('click', this.enterLandscapeFromPlay);
  }

  /** Tente le verrouillage au premier geste de jeu, sans intercepter les liens des réglages. */
  private enterLandscapeFromPlay = (event: MouseEvent): void => {
    if (!(event.target instanceof Element) || !event.target.closest('.placement-map, .placement-objects, .copilot-controls')) return;
    this.dialog.removeEventListener('click', this.enterLandscapeFromPlay);
    this.landscape.enter();
  };

  /** Rétablit le mode classique sur le serveur avant de retirer la carte. */
  private exitMap(): void {
    if (this.session.canPlay && this.state?.scenario?.guide?.seat !== this.seat) this.session.send({ type: 'SetAccessibility', on: false });
  }

  /** Rouvre la visée si le joueur revient à un bonus qu’il avait déjà armé. */
  resumeBonus(): boolean {
    const arm = this.ownBonus();
    if (!this.dialog.open || !this.enabled || this.pending || !arm || !this.canUse(arm.kind)) return false;
    this.choose(arm.kind);
    return true;
  }

  /** Sélectionne une fois chaque armement confirmé, y compris le stock préparé par T2. */
  private syncArmedBonus(): void {
    if (!this.dialog.open || !this.enabled || this.pending) return;
    const arm = this.ownBonus();
    const key = arm ? `${arm.kind}:${arm.version}` : undefined;
    if (this.draft && this.draft.kind !== 'tangible'
      && (this.draft.kind !== arm?.kind || this.draft.arm.version !== arm.version)) this.clearDraft();
    if (arm && key !== this.selectedArm && this.canUse(arm.kind)) {
      this.selectedArm = key;
      this.choose(arm.kind);
    } else if (!arm) this.selectedArm = undefined;
  }

  /** Exclut le bonus adverse et l’encre, qui s’utilise directement au bouton. */
  private ownBonus() {
    const arm = this.state && armedPickup(this.state);
    return arm?.team === playerTeam(this.seat) && arm.kind !== 'ink' ? arm : undefined;
  }

  /** Crée le brouillon de l'outil choisi avec un repère modifiable sur le circuit. */
  private choose(tool: PlacementTool, announce = true): void {
    const state = this.state, track = state?.track, armed = this.ownBonus();
    if (!state || !track || !this.enabled || !this.canUse(tool)) return;
    this.map.cancel();
    const pos = this.draft?.pos ?? pointAlong(track, this.along, this.lateral);
    if (!pos) return;
    if (tool === 'boost' && armed) {
      this.draft = { kind: tool, arm: armed, pos, angle: transverseAngle(track, pos), width: remoteBoostWidth(state.params) };
    } else if (tool === 'slingshot' && armed) {
      this.draft = { kind: tool, arm: armed, pos, angle: aimBearing(pos, state.params), power: .5 };
      this.controls.precision.open = false;
    } else if (tool === 1) {
      const wall = state.tangibles[1];
      this.draft = { kind: 'tangible', id: 1, pos, angle: wall?.angle ?? 0, lengthPx: wall?.lengthPx };
    } else if (typeof tool === 'number') {
      this.draft = { kind: 'tangible', id: tool, pos, angle: 0 };
    }
    if (announce) this.response.textContent = '';
    this.refresh();
  }

  /** Gère l'appui, le tracé et le relâchement d'un seul contact. */
  private onGesture(event: MapGesture): void {
    if (event.phase === 'cancel') {
      this.draft = this.gesture.cancel() ?? this.draft;
      this.refresh();
      return;
    }
    if (!this.enabled || this.pending || !this.state) return;
    const precision = !!this.draft && this.controls.precision.open;
    if (event.phase === 'end' && event.tapStart && !precision && this.removeAtTap(event, this.state)) return;
    if (!this.draft) return;
    if (event.phase === 'end' && event.tapStart && precision) {
      this.pickOnMap(event.point);
      return;
    }
    if (event.phase === 'start') {
      this.gesture.begin(event.point, this.draft, this.state.params, this.state, event.worldPerPixel);
      this.response.textContent = '';
    }
    this.draft = this.gesture.project(event.point, this.state.params) ?? this.draft;
    if (event.phase === 'end' && this.gesture.active) {
      const release = this.gesture.release();
      if ('before' in release) this.draft = release.before;
      this.along = trackPercent(this.state.track!, this.draft.pos);
      this.lateral = 0;
      this.controls.setPosition(this.along);
      if (release.action === 'confirm' && !precision) this.submit();
      else if (release.action === 'short-press') this.response.textContent = 'Glissez pour viser ou maintenez le doigt pour incliner.';
      else if (release.action === 'short-trace') this.response.textContent = 'Tracez un segment, puis relâchez pour poser.';
      else if (release.action === 'manual-aim') this.response.textContent = 'Visée manuelle disponible dans Viser avec les commandes.';
    }
    this.refresh();
  }

  /** Place un aperçu au point touché quand les commandes de précision sont ouvertes. */
  private pickOnMap(pos: RemotePlacementTarget['pos']): void {
    const target = this.gesture.cancel() ?? this.draft, track = this.state?.track;
    if (!target || !track) return;
    this.along = trackPercent(track, pos);
    this.lateral = 0;
    this.controls.setPosition(this.along);
    this.edit({ ...target, pos });
  }

  /** Règle la largeur dans les limites communes au geste tactile et à la pose serveur. */
  private adjustBoostWidth(step: number): void {
    if (this.draft?.kind !== 'boost' || !this.state) return;
    const max = remoteBoostWidth(this.state.params);
    const width = Math.min(max, Math.max(Math.min(BOOST_MIN_WIDTH, max), this.draft.width + step * 10));
    this.edit({ ...this.draft, width });
  }

  /** Un tap sur le même objet retire celui-ci sans engager une pose à cet endroit. */
  private removeAtTap(event: Extract<MapGesture, { phase: 'end' }>, state: GameState): boolean {
    if (!event.tapStart || this.action.waiting) return false;
    const id = touchedTangible(state, event.tapStart, event.worldPerPixel);
    if (!id || id !== touchedTangible(state, event.point, event.worldPerPixel) || state.tangiblePlacement?.id === id) return false;
    const scenario = state.scenario;
    if (scenario?.guide && (scenario.guide.seat !== this.seat || scenario.steps[scenario.step] !== 'remove-wall' || id !== 1)) return false;
    this.draft = this.gesture.cancel() ?? this.draft;
    this.response.textContent = '';
    this.action.run(() => this.session.send({ type: 'TangibleRemoved', id }), next => {
      if (next.tangibles[id]?.status !== 'parked') return false;
      if (this.draft?.kind === 'tangible' && this.draft.id === id) this.draft = null;
      this.response.textContent = id === 1 ? 'Mur remis en réserve.' : `Pilier ${id - 1} remis en réserve.`;
      return true;
    });
    return true;
  }

  /** Recalcule la trajectoire pendant le maintien. */
  private onTilt(): void {
    if (this.state) this.draft = this.gesture.projectTilt(this.state.params) ?? this.draft;
    this.refresh();
  }

  /** Soumet seulement une action valide et attend sa réponse avant un autre envoi. */
  private submit(): void {
    const target = this.draft, state = this.state;
    if (!state || !target || !this.enabled || this.gesture.active || this.pending || this.action.waiting) return;
    if ('reason' in prepareRemotePlacement(state, target)) return;
    const id = this.session.requestPlacement(target);
    if (id === null) return;
    this.pending = { id, target, restoreFocus: document.activeElement === this.confirm };
    this.response.textContent = 'Confirmation en cours…';
    this.refresh();
  }

  /** Annonce la réponse privée et passe au second pilier encore en réserve. */
  private receiveResult(): void {
    const pending = this.pending, result = this.session.lastPlacement;
    if (!pending) return;
    if (result?.requestId === pending.id) {
      this.pending = null;
      this.response.textContent = result.ok ? '✓ Action confirmée sur la table.' : `× ${REASONS[result.reason]}`;
      if (result.ok) {
        this.draft = null;
        this.selectNextPillar(pending.target);
      }
      if (pending.restoreFocus && this.dialog.open) {
        this.refresh();
        if (!result.ok && !this.confirm.disabled) this.confirm.focus();
        else this.controls.focusTool(toolOf(this.draft ?? pending.target));
      }
    } else if (!this.session.canPlay) {
      this.pending = null;
      this.response.textContent = 'Connexion interrompue. Vérifiez la table avant de réessayer.';
    }
  }

  /** Prépare l'autre pilier pour une seconde pose directe si celui-ci est encore en réserve. */
  private selectNextPillar(target: RemotePlacementTarget): void {
    if (target.kind !== 'tangible' || target.id === 1 || !this.dialog.open) return;
    const other = target.id === 2 ? 3 : 2;
    if (this.state?.tangibles[other]?.status !== 'placed') this.choose(other, false);
  }

  /** Efface la visée et remet à zéro une prise interrompue. */
  private clearDraft(): void {
    this.map.cancel();
    this.gesture.cancel();
    this.draft = null;
    if (!this.dialog.open) this.tilt.stop();
    this.refresh();
  }

  /** Filtre les outils selon la pose physique en cours et le stock armé. */
  private canUse(tool: PlacementTool): boolean {
    const state = this.state;
    if (!state || state.tangiblePlacement) return false;
    return typeof tool === 'number' ? state.tangiblePlacementMode === 'touch' : this.ownBonus()?.kind === tool;
  }

  /** Déplace la visée avec le curseur et les réglages latéraux. */
  private pickAlong(percent: number, offset: number): void {
    const draft = this.draft, track = this.state?.track;
    if (!draft || !track) return;
    const pos = pointAlong(track, percent, offset);
    if (!pos) return;
    this.along = percent;
    this.lateral = offset;
    this.edit({ ...draft, pos });
  }

  /** Actualise le brouillon depuis une commande qui n'exige aucun geste maintenu. */
  private edit(target: RemotePlacementTarget): void {
    if (!this.enabled || this.gesture.active || this.pending) return;
    this.draft = target;
    this.response.textContent = '';
    this.refresh();
  }

  /** Affiche le plan, les réglages disponibles et la raison d'un refus éventuel. */
  private refresh(): void {
    const state = this.state;
    if (!this.dialog.open || !state) return;
    const target = this.draft, held = this.gesture.active, ready = this.enabled && !this.pending && !this.action.waiting && !held;
    const tool = target && toolOf(target);
    const preview = target && prepareRemotePlacement(state, target);
    const message = !this.session.canPlay ? 'Connexion interrompue. Reconnexion en cours…'
      : !this.enabled ? REASONS.phase
      : target && preview ? describePreview(state, target, preview, held) : 'Choisissez un objet ou activez un bonus disponible.';
    if (message !== this.preview.textContent) this.preview.textContent = message;
    this.controls.update(tool, target, ready, id => this.canUse(id));
    this.controls.updateTilt(this.tilt.status, this.gyroSetup.available, ready);
    this.controls.precision.hidden = !target;
    this.confirm.hidden = !target || !this.controls.precision.open;
    this.cancel.hidden = !target;
    this.confirm.disabled = !ready || !preview || 'reason' in preview;
    this.cancel.disabled = !!this.pending;
    this.map.draw(state, target, preview, this.session.sync.now(), this.gesture.trace, this.controls.precision.open);
  }
}

/** Identifie le bouton correspondant au brouillon courant. */
function toolOf(target: RemotePlacementTarget): PlacementTool {
  return target.kind === 'tangible' ? target.id : target.kind;
}
