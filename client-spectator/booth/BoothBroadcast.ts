/** Branche la caméra cabine sur le flux du spectateur et pilote ses interventions. */
import type { RaceIncident, RaceViewState } from '../../server/protocol/raceView.js';
import type { ThemeId } from '../../server/protocol/theme.js';
import { BrowserNarrator } from '../commentary/BrowserNarrator.js';
import { CommentaryDirector } from '../commentary/CommentaryDirector.js';
import { RaceMoments } from '../commentary/RaceMoments.js';
import { BoothStage } from './BoothStage.js';
import { boothShot, type BoothMode, type BoothShot } from './broadcastShot.js';
import { FinishSegment } from './FinishSegment.js';

type BoothHeadline = { title: string; detail?: string; team?: 'A' | 'B' };

export class BoothBroadcast {
  private readonly moments = new RaceMoments();
  private readonly director = new CommentaryDirector();
  private readonly narrator = new BrowserNarrator();
  private readonly finish = new FinishSegment();
  private readonly menu = document.querySelector<HTMLSelectElement>('#booth-mode');
  private readonly audio = document.querySelector<HTMLButtonElement>('#booth-audio');
  private readonly label: HTMLElement;
  private readonly result: HTMLElement;
  private readonly resultTitle: HTMLElement;
  private readonly resultDetail: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private mode: BoothMode = 'auto';
  private stage: BoothStage | null = null;
  private lastPhase: RaceViewState['phase'] | null = null;
  private replaying = false;
  private shot: BoothShot = 'hidden';
  private pauseSince: number | null = null;
  private pauseChat = false;
  private captionUntil = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly root: HTMLElement) {
    this.label = this.root.querySelector<HTMLElement>('.booth-label')!;
    this.result = this.root.querySelector<HTMLElement>('.booth-result')!;
    this.resultTitle = this.result.querySelector('h2')!;
    this.resultDetail = this.result.querySelector('p')!;
    this.caption = this.root.querySelector<HTMLElement>('.booth-caption')!;
    this.canvas = this.root.querySelector('canvas')!;
    const menu = this.menu;
    if (menu) menu.value = this.mode;
    menu?.addEventListener('change', () => {
      this.mode = menu.value as BoothMode;
      this.stop();
      this.syncAudio();
    });
    this.audio?.addEventListener('click', () => {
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
    if (on) {
      this.moments.reset();
      this.stop();
    }
  }

  observe(state: RaceViewState, t: number): void {
    if (document.hidden) return;
    if (state.scenarioBanner) {
      if (this.lastPhase !== null) this.clear();
      return;
    }
    if (state.phase !== this.lastPhase) this.phase(state, t);
    if (this.mode === 'off' || this.replaying) return;
    if (state.phase === 'PAUSED' && this.pauseSince !== null && !this.pauseChat && t - this.pauseSince >= 8500) {
      this.pauseChat = true;
      this.director.offer({ kind: 'breakChat', at: t });
    }
    for (const cue of this.moments.observe(state, t)) {
      if (cue.kind !== 'result') this.director.offer(cue);
    }
  }

  incident(event: RaceIncident): void {
    if (this.mode === 'off' || this.replaying || document.hidden) return;
    const cue = this.moments.incident(event);
    if (cue) this.director.offer(cue, 100);
  }

  /** Propose un plan au mélangeur sans lancer la parole avant la prise d'antenne. */
  request(state: RaceViewState, now: number, time: number, automatic: boolean, replay: boolean): BoothShot {
    const mode = this.mode === 'auto' && !automatic ? 'off' : this.mode;
    const active = this.active(time);
    if (mode === 'auto' && state.phase === 'PAUSED' && this.pauseSince !== null && now - this.pauseSince < 1200) return 'hidden';
    return boothShot(mode, state, now, active, replay, state.phase === 'RESULT' && mode === 'auto'
      && this.finish.wantsBooth(now, active));
  }

  /** Affiche et anime uniquement le plan effectivement envoyé à l'antenne. */
  present(shot: BoothShot, state: RaceViewState, now: number, time: number, theme: ThemeId | null,
    canComment: boolean, result: BoothHeadline | null): void {
    if (shot === 'hidden' && this.shot !== 'hidden' && (!canComment || state.phase === 'RESULT')) this.stop();
    if (canComment && state.phase === 'RESULT' && shot !== 'hidden') {
      const [headline, analysis] = this.finish.take(state, now);
      if (headline) this.director.offer(headline);
      if (analysis) this.director.offer(analysis, 1600);
    }
    if (canComment && (state.phase !== 'RESULT' || shot !== 'hidden')) this.comment(now, time);
    if (shot === 'hidden' && canComment && this.mode === 'auto' && state.phase === 'RACE' && this.active(time)) shot = 'corner';
    this.paint(shot);
    if (shot === 'hidden') return;

    this.stage ??= new BoothStage(this.canvas);
    const status = state.phase === 'PAUSED' ? 'Course en pause' : state.phase === 'READY' ? 'Avant le départ'
      : state.phase === 'RESULT' ? 'Après-course' : 'En direct · La cabine';
    if (this.label.textContent !== status) this.label.textContent = status;
    this.root.dataset.phase = state.phase;
    this.result.hidden = shot !== 'full' || !result;
    if (result && !this.result.hidden) {
      this.result.dataset.team = result.team ?? '';
      if (this.resultTitle.textContent !== result.title) this.resultTitle.textContent = result.title;
      if (this.resultDetail.textContent !== (result.detail ?? '')) this.resultDetail.textContent = result.detail ?? '';
    }
    this.stage.draw(theme ?? state.theme, time, this.reduced.matches, this.narrator.timing);
  }

  canComment(state: RaceViewState, now: number, automatic: boolean): boolean {
    if (this.mode === 'auto' && !automatic || this.replaying) return false;
    return boothShot(this.mode, state, now, true, false, true) !== 'hidden'
      && (this.mode !== 'auto' || state.phase !== 'PAUSED' || (this.pauseSince !== null && now - this.pauseSince >= 1200));
  }

  private comment(now: number, time: number): void {
    const line = this.director.next(now, this.narrator.speaking);
    if (line) {
      this.stage ??= new BoothStage(this.canvas);
      this.narrator.speak(line);
      this.stage.show(line, time, this.narrator.timing?.line === line);
      this.caption.dataset.speaker = line.role;
      this.caption.textContent = `${line.role === 'direct' ? 'Bip' : 'Clac'} · ${line.text}`;
      this.captionUntil = time + 6300;
    }
    if (!this.active(time) && time > this.captionUntil && this.caption.textContent) this.caption.textContent = '';
  }

  private active(time: number): boolean {
    return this.stage?.isActive(time, this.narrator.timing) === true;
  }

  private paint(shot: BoothShot): void {
    if (this.shot === shot) return;
    const wasCorner = this.shot === 'corner';
    this.shot = shot;
    this.root.setAttribute('aria-hidden', String(shot === 'hidden'));
    this.root.dataset.visible = String(shot !== 'hidden');
    this.root.hidden = shot === 'hidden' && (!wasCorner || this.replaying);
    if (shot !== 'hidden') this.root.dataset.shot = shot;
  }

  clear(): void {
    this.moments.reset();
    this.stop();
    this.lastPhase = null;
    this.pauseSince = null;
    this.replaying = false;
    this.finish.reset();
    this.paint('hidden');
    this.root.hidden = true;
  }

  private phase(state: RaceViewState, at: number): void {
    const previous = this.lastPhase;
    this.lastPhase = state.phase;
    this.pauseSince = null;
    this.pauseChat = false;
    if (state.phase === 'RESULT') {
      this.stop();
      if (previous === 'RACE' || previous === 'PAUSED') this.finish.begin(at);
      return;
    }
    this.finish.reset();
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
    if (!this.audio) return;
    const available = this.narrator.voices.length > 0;
    this.audio.disabled = this.mode === 'off' || !available;
    this.audio.textContent = !available ? 'Sous-titres seuls' : this.narrator.enabled ? 'Couper les voix' : 'Activer les voix';
    this.audio.setAttribute('aria-pressed', String(this.narrator.enabled));
    this.caption.setAttribute('aria-live', this.narrator.enabled ? 'off' : 'polite');
  }
}

/** Initialise la cabine sur chaque écran où elle peut prendre l'antenne. */
export function attachBooth(): BoothBroadcast | null {
  const root = document.querySelector<HTMLElement>('#booth-camera');
  return root ? new BoothBroadcast(root) : null;
}
