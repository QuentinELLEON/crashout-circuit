/** Présente le direct, les sous-titres et l'historique sans déclencher de son. */
import type { RaceViewState } from '../../server/protocol/raceView.js';
import type { Team } from '../../server/types.js';
import { TrackLayer, type MapColors } from '../../client-shared/raceMap/TrackLayer.js';
import { CAR_COLORS, drawObjects2d } from '../../client-shared/raceMap/objects2d.js';
import type { SpokenMoment } from './CommentaryDirector.js';

const colors: MapColors = { ground: '#141d25', road: '#374653', edge: '#aabac7', edgeWidth: 4 };
const roleLabel = { direct: 'Direct', analyse: 'Analyse' };
const phaseLabel: Record<RaceViewState['phase'], string> = {
  LOBBY: 'En attente', SETUP: 'Préparation', MAP: 'Création du circuit', READY: 'Sur la grille',
  RACE: 'En course', PAUSED: 'En pause', RESULT: 'Arrivée',
};

export class CommentaryView {
  private readonly canvas = document.querySelector<HTMLCanvasElement>('#comment-map')!;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly tracks = document.querySelector<HTMLElement>('#comment-waiting')!;
  private readonly source = document.querySelector<HTMLElement>('#comment-connection')!;
  private readonly phase = document.querySelector<HTMLElement>('#comment-phase')!;
  private readonly current = document.querySelector<HTMLElement>('#comment-caption')!;
  private readonly role = document.querySelector<HTMLElement>('#comment-role')!;
  private readonly history = document.querySelector<HTMLOListElement>('#comment-history')!;
  private readonly scores = {
    A: document.querySelector<HTMLElement>('#comment-team-a')!,
    B: document.querySelector<HTMLElement>('#comment-team-b')!,
  };
  private layer = new TrackLayer();
  private lastDrawn: RaceViewState | null = null;

  status(message: string): void { setText(this.source, message); }
  audio(enabled: boolean): void { this.current.setAttribute('aria-live', enabled ? 'off' : 'polite'); }

  reset(): void {
    this.layer = new TrackLayer();
    this.history.replaceChildren();
    this.wait('En attente du prochain fait de course.');
    this.draw(null, 0);
  }

  wait(message: string): void {
    delete this.role.closest<HTMLElement>('.caption')!.dataset.role;
    setText(this.role, 'Commentaire');
    setText(this.current, message);
  }

  /** Affiche la réplique au moment où elle est lue, et conserve huit lignes à relire. */
  show(line: SpokenMoment, elapsed: number | null): void {
    const speaker = roleLabel[line.role];
    this.role.closest<HTMLElement>('.caption')!.dataset.role = line.role;
    setText(this.role, speaker);
    setText(this.current, line.text);
    const entry = document.createElement('li'), label = document.createElement('strong'), text = document.createElement('p');
    entry.dataset.role = line.role;
    label.textContent = speaker;
    text.textContent = line.text;
    entry.append(label);
    if (elapsed !== null) {
      const time = document.createElement('time'), seconds = Math.floor(Math.max(0, elapsed) / 1000);
      time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      entry.append(time);
    }
    entry.append(text);
    this.history.prepend(entry);
    if (this.history.children.length > 8) this.history.lastElementChild?.remove();
  }

  /** Dessine le plan existant en 2D et n'actualise les scores que quand leur texte change. */
  draw(state: RaceViewState | null, now: number): void {
    const { ctx, canvas } = this;
    this.tracks.hidden = Boolean(state?.track);
    const remaining = state?.phase === 'RACE' ? Math.ceil((state.sessionStartAt - now) / 1000) : 0;
    setText(this.phase, remaining > 0 ? `Départ dans ${remaining}` : state ? phaseLabel[state.phase] : 'En attente');
    this.scores.B.hidden = Boolean(state?.soloTest);
    for (const team of ['A', 'B'] as const) this.score(team, state, now);
    if (!state?.track) {
      if (this.lastDrawn) ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.lastDrawn = null;
      return;
    }
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (w < 1 || h < 1) return;
    if (canvas.width === w && canvas.height === h && this.lastDrawn === state && state.phase !== 'RACE') return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const scale = Math.min(w / state.params.logicalWidth, h / state.params.logicalHeight);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate((w - scale * state.params.logicalWidth) / 2, (h - scale * state.params.logicalHeight) / 2);
    ctx.scale(scale, scale);
    ctx.drawImage(this.layer.get(state, colors), 0, 0);
    drawObjects2d(ctx, state, state.cars, state.phase === 'PAUSED' ? state.pausedAt : now);
    if (scale / ratio < .32) this.markCars(state, ratio / scale);
    ctx.restore();
    this.lastDrawn = state;
  }

  /** Trace un repère de taille écran quand le kart serait réduit à quelques pixels. */
  private markCars(state: RaceViewState, screenPixel: number): void {
    const ctx = this.ctx;
    for (const team of state.soloTest ? ['A'] as const : ['A', 'B'] as const) {
      const { pos, disabled } = state.cars[team];
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 5 * screenPixel, 0, 2 * Math.PI);
      ctx.lineWidth = 2 * screenPixel;
      ctx.fillStyle = '#141d25'; ctx.fill();
      ctx.strokeStyle = disabled ? '#d3bbc3' : CAR_COLORS[team]; ctx.stroke();
    }
  }

  private score(team: Team, state: RaceViewState | null, now: number): void {
    const car = state?.cars[team], label = this.scores[team].lastElementChild!;
    if (!state || !car || !state.track) { setText(label, '—'); return; }
    const tour = Math.min(state.params.lapsToWin, car.lap + 1);
    const status = car.disabled ? 'Panne' : car.respawnUntil > now ? 'Reprise' : car.boostUntil > now ? 'Turbo' : `Vie ${Math.ceil(car.hp)}`;
    setText(label, `Tour ${tour}/${state.params.lapsToWin} · ${status}`);
  }
}

function setText(node: Element, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}
