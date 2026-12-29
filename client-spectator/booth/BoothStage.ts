/** Réalise un plan de la cabine en réutilisant le décor et les poses du duo. */
import type { ThemeId } from '../../server/protocol/theme.js';
import type { VoiceTiming } from '../commentary/BrowserNarrator.js';
import type { Line, Moment } from '../commentary/commentaryLines.js';
import { hostPose, moodFor, mouthAt, mouthTrack, type MouthTrack } from './acting.js';
import { paintHost } from './hosts.js';
import { paintDesk, paintRoom, STUDIO_H, STUDIO_W } from './scenography.js';

type StudioLine = Line & { kind?: Moment };
type Performance = { line: StudioLine; at: number; track: MouthTrack; voiced: boolean };

export class BoothStage {
  private readonly backdrop = document.createElement('canvas');
  private readonly room = this.backdrop.getContext('2d')!;
  private readonly ctx: CanvasRenderingContext2D;
  private theme: ThemeId | undefined;
  private current: Performance | null = null;
  private nextPaint = 0;
  private lastReduced: boolean | undefined;
  private paintedLine: StudioLine | undefined;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  show(line: StudioLine, time: number, voiced: boolean): void {
    const rate = line.role === 'analyse' ? .94 : line.delivery === 'strong' ? 1.1 : 1;
    this.current = { line, at: time, voiced, track: mouthTrack(line.text, rate) };
    this.nextPaint = 0;
  }

  clear(): void {
    this.current = null;
    this.nextPaint = 0;
  }

  /** Reste à l'image un instant après la parole pour laisser la réaction se lire. */
  isActive(time: number, timing: VoiceTiming | null): boolean {
    const current = this.current;
    if (!current) return false;
    return timing?.line === current.line || time - current.at < current.track.duration + 1100;
  }

  /** Ne redessine le décor qu'en cas de changement de thème et limite le rafraîchissement du studio. */
  draw(theme: ThemeId, time: number, reduced: boolean, timing: VoiceTiming | null): void {
    const themeChanged = theme !== this.theme;
    const playing = this.isActive(time, timing) ? this.current : null;
    if (!themeChanged && this.lastReduced === reduced && this.paintedLine === playing?.line
      && (reduced || time < this.nextPaint)) return;
    this.lastReduced = reduced;
    this.paintedLine = playing?.line;
    this.nextPaint = time + (playing ? 33 : 75);
    if (themeChanged) this.setTheme(theme);
    const scale = theme === 'retro' ? .5 : 1;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.drawImage(this.backdrop, 0, 0, STUDIO_W, STUDIO_H);
    const active = playing ? performanceAt(playing, time, timing) : undefined;
    paintHost(this.ctx, 'direct', theme, hostPose('direct', time, reduced, active));
    paintHost(this.ctx, 'analyse', theme, hostPose('analyse', time, reduced, active));
    paintDesk(this.ctx, theme, active?.role);
  }

  private setTheme(theme: ThemeId): void {
    this.theme = theme;
    const scale = theme === 'retro' ? .5 : 1;
    this.canvas.dataset.theme = theme;
    this.backdrop.width = this.canvas.width = STUDIO_W * scale;
    this.backdrop.height = this.canvas.height = STUDIO_H * scale;
    this.room.setTransform(scale, 0, 0, scale, 0, 0);
    paintRoom(this.room, theme);
  }
}

/** Recale le mouvement des lèvres sur les frontières de mots quand le navigateur les publie. */
function performanceAt(play: Performance, time: number, speech: VoiceTiming | null) {
  const timing = speech?.line === play.line ? speech : null;
  const base = timing?.startedAt ?? play.at;
  const anchor = timing?.boundary && { index: timing.boundary.index, elapsed: timing.boundary.at - base };
  const mouth = play.voiced && timing?.startedAt == null ? { open: 0, round: 0 }
    : mouthAt(play.track, time - base, anchor ?? undefined);
  const mood = moodFor(play.line.kind ?? (play.line.delivery === 'strong' ? 'boost' : 'ready'));
  return { role: play.line.role, mood, age: time - base, mouth };
}
