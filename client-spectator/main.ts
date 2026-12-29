/** Coordonne le plan de la table, les caméras 3D partagées et les réactions du public. */
import { StateSync } from '../client-shared/net.js';
import { RaceFrames } from '../client-shared/raceMap/raceFrames.js';
import { SceneSlot } from '../client-shared/race3d/SceneSlot.js';
import type { Team } from '../server/types.js';
import type { ThemeId } from '../server/protocol/theme.js';
import type { EmoteMsg } from '../server/protocol/emotes.js';
import { SpectatorConnection } from './spectatorConnection.js';
import { RaceProgram, usesIncidentReplay, type RacePicture } from './camera/RaceProgram.js';
import { RaceScreen, raceMessage } from './ui/RaceScreen.js';
import { RaceScoreboard } from './ui/RaceScoreboard.js';
import { ShotTransition } from './camera/ShotTransition.js';
import { FreeCamera } from './camera/FreeCamera.js';
import { SpectatorCamera } from './camera/SpectatorCamera.js';
import { attachCameraControls } from './camera/freeCamControls.js';
import { SpectatorPlan } from './renderer/SpectatorPlan.js';
import { drawSpectatorEmotes } from './renderer/emoteLayer.js';
import { CameraControlsUI } from './ui/CameraControls.js';
import { EmoteDock } from './ui/EmoteDock.js';
import { AudienceVote } from './ui/AudienceVote.js';
import { InkOverlay } from '../client-shared/inkOverlay.js';
import type { CameraMode, SpectatorView } from './spectatorState.js';
import { attachBooth } from './booth/BoothBroadcast.js';

const canvas = document.querySelector<HTMLCanvasElement>('#spectator-canvas')!;
const ctx = canvas.getContext('2d')!;
const sync = new StateSync();
const frames = new RaceFrames();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const interactive = document.body.dataset.spectatorView !== 'grand-prix';
const view: SpectatorView = {
  state: null, mode: interactive ? 'director' : 'travelling', followTeam: 'A', connected: false, sceneStatus: 'idle', sceneFailed: false,
  now: () => sync.now(), status: 'CONNEXION', emotes: [],
};
const camera = new SpectatorCamera();
const free = new FreeCamera();
const program = new RaceProgram();
const replayIndicator = document.querySelector<HTMLElement>('#replay-indicator')!;
const shotFade = document.querySelector<HTMLElement>('#shot-fade')!;
const shotTitle = shotFade.querySelector('span')!;
const transition = new ShotTransition();
const scenarioBanner = document.querySelector<HTMLElement>('#scenario-banner')!;
const plan = new SpectatorPlan();
const raceScreen = new RaceScreen();
const scoreboard = new RaceScoreboard();
const booth = attachBooth();
let pausedPicture = '';
const scene = new SceneSlot(reason => {
  view.sceneFailed = true;
  view.sceneStatus = reason;
  if (usesIncidentReplay(view.mode)) controls?.sync(view);
  else select('plan');
});
scene.canvas.id = 'spectator-webgl';
canvas.after(scene.canvas);
// La vue cockpit reprend le regard du pilote : sa tache d'encre passe sous les commandes du spectateur.
const ink = new InkOverlay({ zIndex: 1, after: scene.canvas });
const viewport = () => ({ w: Math.max(1, innerWidth), h: Math.max(1, innerHeight) });
let theme: ThemeId | null = null;

const controls = interactive ? new CameraControlsUI({
  onSelectCamera: select,
  onResetFree: () => free.reset(),
  onThemeChange: id => { theme = id; controls?.setThemeName(theme ?? view.state?.theme); },
}, theme) : null;

const connection = new SpectatorConnection({
  frame: ({ state, t }) => {
    view.state = sync.apply(state, t);
    document.body.classList.toggle('has-race', !!view.state.track);
    frames.update(view.state, t);
    program.record(view.state, t);
    booth?.observe(view.state, t);
    scoreboard.sync(view.state);
    dock?.recordRace(view.state, t);
    if (state.soloTest && view.followTeam === 'B') {
      select(view.mode === 'pov' || view.mode === 'tps' ? 'plan' : view.mode, 'A');
    }
    controls?.setThemeName(theme ?? state.theme);
    dock?.setSolo(state.soloTest);
    controls?.sync(view);
  },
  incident: incident => {
    dock?.pushIncident(incident);
    booth?.incident(incident);
    if (usesIncidentReplay(view.mode) && view.state) program.incident(incident, view.state);
  },
  emote: receiveEmote,
  join: href => {
    const join = document.querySelector<HTMLAnchorElement>('#join-race');
    if (!join) return;
    join.href = href;
    join.hidden = false;
  },
  status: (connected, status) => {
    if (!connected) { program.reset(); booth?.clear(); }
    view.connected = connected;
    view.status = status;
    controls?.sync(view);
    dock?.tick(connected);
  },
}, interactive);

const dock = interactive ? new EmoteDock((emote, target) => {
  void connection.send(emote, target).catch(() => dock?.showRefusal());
}) : null;
const audience = interactive ? new AudienceVote((poll, bonus) => connection.vote(poll, bonus)) : null;

const updateCamera = controls ? attachCameraControls(canvas, view, camera, free, {
  onModeChange: select, onViewStep: direction => controls.step(direction), viewport, poses: currentPoses,
}) : null;
controls?.sync(view);
requestAnimationFrame(draw);
void connection.open().catch(() => {
  view.status = 'Serveur injoignable';
  controls?.sync(view);
});

/** Change uniquement la caméra de ce spectateur. */
function select(mode: CameraMode, team = view.followTeam): void {
  if (view.state?.soloTest) team = 'A';
  if (mode !== 'plan' && (!view.state?.track || view.sceneFailed)) return;
  camera.hoverTeam = null;
  if (view.followTeam !== team || mode === 'pov') dock?.setTarget(team);
  if (view.mode !== mode) program.reset(team);
  view.mode = mode;
  view.followTeam = team;
  controls?.sync(view);
}

function currentPoses() {
  const state = view.state!;
  const now = state.phase === 'PAUSED' ? state.pausedAt : sync.now();
  return reduced.matches ? state.cars : frames.poses(now);
}

function receiveEmote(msg: EmoteMsg): void {
  dock?.pushFeed(msg);
  view.emotes.push({ emote: msg.emote, target: msg.target, at: performance.now(), dur: 2400, seed: Math.random() * 100 });
  if (view.emotes.length > 24) view.emotes.shift();
}

/** Annonce le scénario guidé en cours : titre, étape (en démonstration) ou simple mention d'évaluation. */
function showScenario(scenario: NonNullable<typeof view.state>['scenarioBanner'] | null): void {
  if (!scenarioBanner) return;
  scenarioBanner.hidden = !scenario;
  const text = !scenario ? '' : scenario.finished ? `${scenario.title} · terminé`
    : scenario.stepTitle ? `${scenario.title} · étape ${scenario.step}/${scenario.total} · ${scenario.stepTitle}` : `${scenario.title} · évaluation en cours`;
  if (scenarioBanner.textContent !== text) scenarioBanner.textContent = text;
}

/** Peint la scène et affiche les messages de phase sur la même horloge que la course. */
function draw(nowPerf: number): void {
  requestAnimationFrame(draw);
  dock?.tick(view.connected, nowPerf);
  const now = sync.now();
  audience?.sync(view.state?.audiencePoll ?? null, view.state?.phase === 'PAUSED' ? view.state.pausedAt : now, view.connected);
  const message = raceMessage(view, now);
  showScenario(view.connected ? view.state?.scenarioBanner ?? null : null);
  const snapshot = view.state;
  const vp = viewport();
  if (!view.connected || document.hidden) {
    resetShot();
    raceScreen.sync(message);
    canvas.style.pointerEvents = 'none';
    ink.update(0, 0, false);
    return;
  }
  if (!snapshot?.track || message?.kind === 'wait' || snapshot.phase === 'MAP') {
    resetShot();
    raceScreen.sync(message);
    canvas.style.pointerEvents = 'none';
    scene.hide();
    ink.update(0, 0, false);
    if (snapshot?.phase === 'MAP') {
      prepareCanvas(vp);
      plan.drawDraft(ctx, withTheme(snapshot), vp.w, vp.h);
    } else canvas.hidden = true;
    return;
  }
  updateCamera?.(nowPerf);
  const state = withTheme(snapshot);
  const automatic = usesIncidentReplay(view.mode);
  const picture = program.frame(state, currentPoses(), {
    mode: view.mode, team: view.followTeam, screen: message?.kind, free, vp, now: state.phase === 'PAUSED' ? state.pausedAt : now,
    time: nowPerf, reduced: reduced.matches, interactive, sceneFailed: view.sceneFailed, hold: transition.holding,
  });
  const boothShot = booth?.request(state, now, nowPerf, automatic, !!picture.replay) ?? 'hidden';
  const fullBooth = boothShot === 'full';
  const target = fullBooth ? { source: 'booth', key: state.phase } as const : picture;
  const fade = transition.frame(target, nowPerf, reduced.matches || message?.kind === 'countdown');
  paintFade(fade.opacity, fade.stinger, target.source);
  if (fade.hold) return;

  booth?.replay(!!picture.replay);
  booth?.present(boothShot, state, now, nowPerf, theme,
    booth.canComment(state, now, automatic), message?.kind === 'result' ? message : null);
  raceScreen.sync(fullBooth ? null : message);
  if (fullBooth) {
    replayIndicator.hidden = true;
    pausedPicture = '';
    if (state.phase === 'READY' && view.sceneStatus !== 'ready' && !view.sceneFailed) paintRace(picture, vp, nowPerf, true);
    canvas.style.pointerEvents = 'none';
    ink.update(0, 0, false);
    return;
  }
  paintRace(picture, vp, nowPerf, !!message);
}

/** Prépare la couche utilisée pour le plan et les réactions. */
function prepareCanvas(vp: ReturnType<typeof viewport>): void {
  const ratio = Math.min(2, devicePixelRatio || 1);
  const width = Math.round(vp.w * ratio), height = Math.round(vp.h * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  ctx.setTransform(canvas.width / vp.w, 0, 0, canvas.height / vp.h, 0, 0);
  ctx.clearRect(0, 0, vp.w, vp.h);
  canvas.hidden = false;
}

function withTheme<T extends { theme: ThemeId }>(state: T): T {
  return theme && theme !== state.theme ? { ...state, theme } : state;
}

function paintRace(picture: RacePicture, vp: ReturnType<typeof viewport>, time: number, message: boolean): void {
  const { camera: shot, poses, team, now, replay } = picture;
  const state = withTheme(picture.state);
  const pauseKey = state.phase === 'PAUSED'
    ? `${state.pausedAt}:${state.theme}:${vp.w}:${vp.h}:${devicePixelRatio}:${view.mode}:${team}` : '';
  if (pauseKey && pauseKey === pausedPicture) return;
  prepareCanvas(vp);
  const rendered = !!shot && !view.sceneFailed && scene.draw(state, poses, shot, team, now, reduced.matches);
  if (!view.sceneFailed) {
    const status = rendered ? 'ready' : !shot ? 'idle' : 'loading';
    if (status !== view.sceneStatus) {
      view.sceneStatus = status;
      controls?.sync(view);
    }
  }
  if (!rendered) scene.hide();
  ink.update(state.cars[view.followTeam].inkUntil, now, rendered && view.mode === 'pov' && (state.phase === 'RACE' || state.phase === 'PAUSED'));
  const map = rendered ? null : picture.map ?? camera.transform(vp);
  if (map) plan.draw(ctx, map, state, poses, now, reduced.matches, camera.hoverTeam);
  canvas.style.pointerEvents = interactive && !message && (view.mode === 'plan' || view.mode === 'free') ? '' : 'none';
  if (interactive && !message && !replay) drawSpectatorEmotes(ctx, view, poses, map, rendered ? scene.projectCar : null, time, reduced.matches);
  replayIndicator.hidden = !rendered || !replay;
  if (rendered && replay) {
    const label = `Ralenti · ${replay.team === 'A' ? 'Cyan' : 'Rose'} · Angle ${replay.angle}`;
    if (replayIndicator.textContent !== label) replayIndicator.textContent = label;
  }
  pausedPicture = rendered || !shot || view.sceneFailed ? pauseKey : '';
}

function paintFade(opacity: number, stinger: string, source = ''): void {
  const value = String(opacity);
  if (shotFade.style.opacity !== value) shotFade.style.opacity = value;
  if (shotTitle.textContent !== stinger) shotTitle.textContent = stinger;
  const feed = stinger ? source : '';
  if (shotFade.dataset.feed !== feed) shotFade.dataset.feed = feed;
}

/** Retire le fondu et l'indicateur lorsque le plan n'est plus affiché. */
function resetShot(): void {
  pausedPicture = '';
  transition.reset();
  paintFade(0, '');
  replayIndicator.hidden = true;
}
