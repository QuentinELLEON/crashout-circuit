/** Branche la caméra cabine sur le flux du spectateur et pilote ses interventions. */
import type { RaceIncident, RaceViewState } from '../../server/protocol/raceView.js';
import type { ThemeId } from '../../server/protocol/theme.js';
import { BrowserNarrator } from '../commentary/BrowserNarrator.js';
import { CommentaryDirector } from '../commentary/CommentaryDirector.js';
import { RaceMoments } from '../commentary/RaceMoments.js';
import { BoothStage } from './BoothStage.js';
import { boothShot, type BoothMode } from './broadcastShot.js';

export class BoothBroadcast {
  private readonly moments = new RaceMoments();
  private readonly director = new CommentaryDirector();
  private readonly narrator = new BrowserNarrator();
  private readonly menu = document.querySelector<HTMLSelectElement>('#booth-mode')!;
  private readonly audio = document.querySelector<HTMLButtonElement>('#booth-audio')!;
  private readonly label: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private mode: BoothMode = 'off';
  private stage: BoothStage | null = null;
  private lastPhase: RaceViewState['phase'] | null = null;
  private replaying = false;
  private pauseSince: number | null = null;
  private pauseChat = false;
  private captionUntil = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly root: HTMLElement) {
    this.label = this.root.querySelector<HTMLElement>('.booth-label')!;
    this.caption = this.root.querySelector<HTMLElement>('.booth-caption')!;
    this.canvas = this.root.querySelector('canvas')!;
    this.menu.value = 'off';
    this.menu.addEventListener('change', () => {
      this.mode = this.menu.value as BoothMode;
      this.clear();
      this.syncAudio();
    });
    this.audio.addEventListener('click', () => {
      this.narrator.enabled = !this.narrator.enabled;
      if (this.narrator.enabled) this.narrator.speak({ text: 'Ici la cabine.', role: 'direct', delivery: 'calm' });
      else this.narrator.stop();
      this.syncAudio();
    });
    this.narrator.onVoices = () => this.syncAudio();
    this.narrator.onAudioError = () => { this.narrator.enabled = false; this.syncAudio(); };
    document.addEventListener('visibilitychange', () => this.clear());
    window.addEventListener('pagehide', () => this.clear());
    this.syncAudio();
  }

  /** Écarte les interventions pendant le ralenti, et reprend sur les nouveaux faits. */
  replay(on: boolean): void {
    if (this.replaying === on) return;
    this.replaying = on;
    if (on) this.clear();
  }

  observe(state: RaceViewState, t: number): void {
    if (this.mode === 'off' || this.replaying || document.hidden) return;
    if (state.scenarioBanner) {
      if (this.lastPhase !== null) this.clear();
      return;
    }
    if (state.phase !== this.lastPhase) this.phase(state, t);
    if (state.phase === 'PAUSED' && this.pauseSince !== null && !this.pauseChat && t - this.pauseSince >= 8500) {
      this.pauseChat = true;
      this.director.offer({ kind: 'breakChat', at: t });
    }
    for (const cue of this.moments.observe(state, t)) this.director.offer(cue);
  }

  incident(event: RaceIncident): void {
    if (this.mode === 'off' || this.replaying || document.hidden) return;
    const cue = this.moments.incident(event);
    if (cue) this.director.offer(cue, 100);
  }

  /** Met la cabine à jour après le choix du plan de course. */
  draw(state: RaceViewState | null, now: number, time: number, theme: ThemeId | null, connected: boolean): void {
    if (!connected || document.hidden || !state || this.mode === 'off' || this.replaying || state.scenarioBanner) {
      this.root.hidden = true;
      return;
    }
    this.stage ??= new BoothStage(this.canvas);
    const line = this.director.next(now, this.narrator.speaking);
    if (line) {
      this.narrator.speak(line);
      this.stage.show(line, time, this.narrator.timing?.line === line);
      this.caption.dataset.speaker = line.role;
      this.caption.textContent = `${line.role === 'direct' ? 'Bip' : 'Clac'} · ${line.text}`;
      this.captionUntil = time + 6300;
    }
    const active = this.stage.isActive(time, this.narrator.timing);
    if (!active && time > this.captionUntil && this.caption.textContent) this.caption.textContent = '';
    const shot = boothShot(this.mode, state, now, active, false);
    this.root.hidden = shot === 'hidden';
    if (this.root.hidden) return;
    if (this.root.dataset.shot !== shot) this.root.dataset.shot = shot;
    const status = state.phase === 'PAUSED' ? 'Course en pause' : state.phase === 'READY' ? 'Avant le départ' : 'Caméra cabine';
    if (this.label.textContent !== status) this.label.textContent = status;
    this.stage.draw(theme ?? state.theme, time, this.reduced.matches, this.narrator.timing);
  }

  clear(): void {
    this.moments.reset();
    this.stop();
    this.lastPhase = null;
    this.pauseSince = null;
    this.root.hidden = true;
  }

  private phase(state: RaceViewState, at: number): void {
    const previous = this.lastPhase;
    this.lastPhase = state.phase;
    this.pauseSince = null;
    this.pauseChat = false;
    if (previous === 'PAUSED' || state.phase === 'PAUSED' || ['LOBBY', 'MAP', 'SETUP'].includes(state.phase)
      || (state.phase === 'RACE' && at < state.sessionStartAt)) this.stop();
    if (state.phase !== 'PAUSED') return;
    this.pauseSince = at;
    this.director.offer({ kind: 'pause', at }, 450);
  }

  private stop(): void {
    this.director.reset();
    this.narrator.stop();
    this.stage?.clear();
    this.caption.textContent = '';
    this.captionUntil = 0;
  }

  private syncAudio(): void {
    const available = this.narrator.voices.length > 0;
    this.audio.disabled = this.mode === 'off' || !available;
    this.audio.textContent = !available ? 'Sous-titres seuls' : this.narrator.enabled ? 'Couper les voix' : 'Activer les voix';
    this.audio.setAttribute('aria-pressed', String(this.narrator.enabled));
    this.caption.setAttribute('aria-live', this.narrator.enabled ? 'off' : 'polite');
  }
}

/** Initialise la cabine uniquement sur les pages qui proposent son réglage. */
export function attachBooth(): BoothBroadcast | null {
  const root = document.querySelector<HTMLElement>('#booth-camera');
  return root ? new BoothBroadcast(root) : null;
}
