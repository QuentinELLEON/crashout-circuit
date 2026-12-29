/** Branche le commentaire sur le direct ou sur le parcours de démonstration. */
import { StateSync } from '../../client-shared/net.js';
import type { RaceViewState } from '../../server/protocol/raceView.js';
import { SpectatorConnection } from '../spectatorConnection.js';
import { RadioNarrator } from './radio/RadioNarrator.js';
import { bindVoices } from './voicePanel.js';
import { CommentaryDirector } from './CommentaryDirector.js';
import { CommentaryView } from './CommentaryView.js';
import { RaceMoments } from './RaceMoments.js';
import type { createDemoRace } from './demoRace.js';
import { THEMES, type ThemeId } from '../../server/protocol/theme.js';
import { BoothStage } from '../booth/BoothStage.js';

const view = new CommentaryView(), director = new CommentaryDirector(), moments = new RaceMoments();
const narrator = new RadioNarrator();
const booth = new BoothStage(document.querySelector<HTMLCanvasElement>('#booth-preview')!);
const costume = document.querySelector<HTMLSelectElement>('#booth-preview-theme')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
costume.append(...THEMES.map(({ name, id }) => new Option(name, id)));
costume.value = 'classic';
const live = document.querySelector<HTMLButtonElement>('#comment-live')!;
const demoButton = document.querySelector<HTMLButtonElement>('#comment-demo')!;
const radioSamples = [...document.querySelectorAll<HTMLAudioElement>('.radio-samples audio')];
const stopSamples = (): void => radioSamples.forEach(sample => sample.pause());
let source: 'live' | 'demo' = 'live', revision = 0, connected = false;
let demo: ReturnType<typeof createDemoRace> | null = null;
let sync = new StateSync(), state: RaceViewState | null = null;
let nextPaint = 0, nextDemoFrame = 0, captionUntil = 0;

const stream = new SpectatorConnection({
  status(ok, status) {
    if (source !== 'live') return;
    connected = ok;
    view.status(status);
    if (!ok) {
      state = null;
      sync = new StateSync();
      quiet();
      moments.reset();
      view.wait('Le commentaire reprendra avec le direct.');
    }
  },
  frame(packet) {
    if (source === 'live' && connected) accept(sync.apply(packet.state, packet.t), packet.t);
  },
  incident(msg) {
    if (source !== 'live' || !connected || document.hidden) return;
    const cue = moments.incident(msg);
    if (cue) director.offer(cue, 100);
  },
}, false);

function reset(next: typeof source): number {
  stream.disconnect();
  source = next;
  demo = null;
  state = null;
  connected = false;
  sync = new StateSync();
  moments.reset();
  quiet(true);
  view.reset();
  live.setAttribute('aria-pressed', String(source === 'live'));
  demoButton.setAttribute('aria-pressed', String(source === 'demo'));
  demoButton.textContent = source === 'demo' ? 'Relancer la démo' : 'Lancer la démo';
  return ++revision;
}

function startLive(): void {
  reset('live');
  view.status('Recherche du salon…');
  void stream.open();
}

async function startDemo(): Promise<void> {
  const token = reset('demo');
  view.status('Préparation de la démo…');
  try {
    const { createDemoRace: create } = await import('./demoRace.js');
    if (token !== revision) return;
    demo = create(Date.now());
    nextDemoFrame = 0;
    view.status('Démo · course simulée');
  } catch {
    if (token === revision) view.status('Démo indisponible. Réessayez.');
  }
}

/** Reçoit un état et arrête les phrases qui n'ont plus de contexte. */
function accept(next: RaceViewState, t: number): void {
  const before = state;
  state = next;
  if (document.hidden) return;
  if (next.phase !== before?.phase || (next.scenarioBanner && !before?.scenarioBanner)) {
    if (next.phase === 'PAUSED' || next.scenarioBanner) {
      quiet();
      view.wait(next.phase === 'PAUSED' ? 'Course en pause.' : 'Scénario guidé en cours.');
    } else if (['LOBBY', 'SETUP', 'MAP'].includes(next.phase)) {
      quiet();
      view.wait('En attente du prochain départ.');
    }
  }
  for (const cue of moments.observe(next, t)) director.offer(cue);
}

function quiet(newSource = false): void {
  director.reset(newSource);
  narrator.stop();
  booth.clear();
  captionUntil = 0;
}

/** Cadence le plan à vingt images par seconde et la source de démonstration à dix. */
function paint(time: number): void {
  requestAnimationFrame(paint);
  if (document.hidden || time < nextPaint) return;
  nextPaint = time + 50;
  const now = source === 'live' ? sync.now() : Date.now();
  if (demo && now >= nextDemoFrame && state?.phase !== 'RESULT') {
    nextDemoFrame = now + 100;
    const snapshot = demo.frame(now);
    accept(snapshot, now);
    const incident = demo.incident(now);
    const cue = incident && moments.incident(incident);
    if (cue) director.offer(cue, 100);
    if (snapshot.phase === 'RESULT') view.status('Démo terminée');
  }
  view.draw(state, now);
  const liveTheme = source === 'live' && state?.track ? state.theme : null;
  costume.disabled = liveTheme !== null;
  if (liveTheme && costume.value !== liveTheme) costume.value = liveTheme;
  booth.draw((costume.value || 'classic') as ThemeId, time, reduced.matches, narrator.timing);
  const line = director.next(now, narrator.speaking);
  if (!line) {
    if (captionUntil && now > captionUntil && !narrator.speaking) {
      view.wait('En attente du prochain fait de course.');
      captionUntil = 0;
    }
    return;
  }
  if (radioSamples.every(sample => sample.paused)) narrator.speak(line);
  booth.show(line, time, narrator.timing?.line === line);
  captionUntil = line.kind === 'result' ? 0 : now + 6500;
  const start = state?.sessionStartAt;
  view.show(line, start && now >= start ? now - start : null);
}

bindVoices(document.body, narrator, on => view.audio(on),
  line => booth.show(line, performance.now(), narrator.timing?.line === line));
for (const sample of radioSamples) sample.addEventListener('play', () => {
  narrator.stop();
  for (const other of radioSamples) if (other !== sample) other.pause();
});
document.querySelector('#comment-audition')?.addEventListener('click', stopSamples, { capture: true });
document.querySelector('#comment-audio')?.addEventListener('click', stopSamples, { capture: true });
live.addEventListener('click', startLive);
demoButton.addEventListener('click', () => { void startDemo(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopSamples();
  quiet();
  moments.reset();
  if (!document.hidden && state) view.wait('En attente du prochain fait de course.');
});
window.addEventListener('pagehide', () => { stopSamples(); quiet(); });
startLive();
requestAnimationFrame(paint);
