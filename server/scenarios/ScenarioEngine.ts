/**
 * Moteur des scénarios guidés (issue #77) : suit l'étape commune, valide par des événements réels, jamais par minuterie.
 * Il se construit à côté de server/modes/Tutorial.ts sans le modifier ; les deux modes s'excluent.
 * Liens : server/scenarios/scenarioTypes.ts, server/scenarios/ScenarioActors.ts, server/scenarios/stepSetup.ts.
 */
import type { ClientMessage, GameState, ItemKind, ScenarioMode, ScenarioState, ScenarioTeamProgress, SeatId, Team } from '../types.js';
import { TEAMS } from '../rules/session/rulesBasics.js';
import type { GameRules } from '../rules/GameRules.js';
import { ScenarioActors } from './ScenarioActors.js';
import { scenarioLogCsv, type ScenarioLogEntry, type ScenarioLogKind } from './scenarioLog.js';
import { applySetup, keepViolated, leaveSetup, giveStock, restoreCar, startPresetRace } from './stepSetup.js';
import type { Need, ScenarioDefinition, ScenarioEvent, ScenarioEventKind, ScenarioStep } from './scenarioTypes.js';
import { CopilotGuide } from './copilot/CopilotGuide.js';
import { readingMs, VALIDATED_HOLD_MS } from './scenarioPacing.js';
import { presentingTrack } from '../track/trackPresentation.js';
import { DRIFT_PILOT, driftPractice, driftScenario } from '../protocol/pilotDrift.js';

/** Retours de jeu existants que le moteur reconnaît comme événements de scénario. */
const FEEDBACK_EVENTS: ReadonlySet<string> = new Set(['pickup', 'itemArmed', 'stoneWarning', 'stoneImpact', 'boostGate', 'boostHit',
  'trackDeformed', 'repairDone', 'carDisabled', 'checkpoint', 'wallHit', 'inkSplat']);
const STEER_THRESHOLD = 0.5;
const HUMAN_WINDOW_MS = 6000;
const NOTE_MAX = 200;

const fresh = (count: number): ScenarioTeamProgress => ({ done: false, progress: new Array<number>(count).fill(0), aid: 0 });

/** Suit un scénario : étape courante, avancement des deux équipes, acteurs simulés et journal. */
export class ScenarioEngine {
  readonly log: ScenarioLogEntry[] = [];
  private readonly actors = new ScenarioActors(this);
  private readonly timers: Array<{ at: number; run: () => void; paused?: boolean }> = [];
  private readonly humanAt: Partial<Record<SeatId, number>> = {};
  private entered = false;
  private acting = false;
  private lastTick = 0;
  private reconnectHold = false;
  private readonly guide?: CopilotGuide;

  constructor(readonly rules: GameRules, readonly def: ScenarioDefinition, readonly mode: ScenarioMode) {
    if (def.copilotTutorial) this.guide = new CopilotGuide(rules, def.copilotTutorial);
  }

  /** État partagé diffusé aux clients. */
  get sc(): ScenarioState { return this.rules.state.scenario!; }

  /** Étape courante, ou null une fois le scénario terminé. */
  get step(): ScenarioStep | null { return this.def.steps[this.sc.step] ?? null; }

  /** Indique si les joueurs dessinent eux-mêmes le circuit dans ce mode. */
  get humanDraws(): boolean {
    return this.def.drawCircuit === 'always' || (this.def.drawCircuit === 'eval' && this.mode === 'eval');
  }

  /** Installe l'état partagé, lance la phase de départ puis entre dans la première étape. */
  start(): void {
    const state: GameState = this.rules.state;
    state.scenario = { id: this.def.id, mode: this.mode, steps: this.def.steps.map(step => step.id), step: 0,
      teams: { A: fresh(this.def.steps[0].needs.length), B: fresh(this.def.steps[0].needs.length) }, finished: false, question: null, notice: {} };
    if (driftScenario(state)) state.seatDevices[DRIFT_PILOT] = 'phone';
    this.record('start', '', `${this.def.title} · ${this.mode === 'demo' ? 'démonstration' : 'évaluation'}`);
    if (this.guide) this.guide.start();
    else if (this.def.start === 'setup') this.rules.enterSetup();
    else if (this.def.start === 'map') this.rules.enterMap('table');
    this.enter();
    this.rules.host.broadcastFull();
  }

  /** Écrit une ligne horodatée avec l'étape, l'équipe et son niveau d'aide courants. */
  record(kind: ScenarioLogKind, team: Team | '', detail: string): void {
    const step = this.step ?? this.def.steps[this.def.steps.length - 1];
    this.log.push({ t: this.rules.now, scenario: this.def.id, mode: this.mode, step: step.id, stepIndex: this.sc.step, team,
      aid: team ? this.sc.teams[team].aid : 0, kind, detail });
  }

  /** Exécute une action en tant qu'acteur : ses événements sont étiquetés `actor`. */
  run(action: () => void): void {
    const previous = this.acting;
    this.acting = true;
    try { action(); } finally { this.acting = previous; }
  }

  /** Programme une action après un délai de la partie ; le délai est suspendu pendant la pause. */
  after(ms: number, run: () => void): void {
    this.timers.push({ at: this.rules.now + ms, run: () => this.run(run) });
  }

  /** Programme une action qui doit s'exécuter même pendant la pause (la reprise demandée par un acteur). */
  afterPaused(ms: number, run: () => void): void {
    this.timers.push({ at: this.rules.now + ms, run: () => this.run(run), paused: true });
  }

  /** Indique si un humain tient ce rôle : téléphone connecté ou commande reçue récemment. */
  isHuman(team: Team, role: 'pilot' | 'copilot'): boolean {
    const seat: SeatId = `${team}-${role}`;
    const player = this.rules.state.seats[seat], last = this.humanAt[seat];
    if (player.connected) return true;
    if (this.guide && role === 'pilot') return !player.taken && last !== undefined;
    return this.rules.now - (last ?? -Infinity) < HUMAN_WINDOW_MS;
  }

  /** Retient qu'un humain vient d'agir sur ce poste ; les gestes d'acteurs ne comptent pas. */
  noteHuman(team: Team, role: 'pilot' | 'copilot'): void {
    if (!this.acting) this.humanAt[`${team}-${role}`] = this.rules.now;
  }

  /** Type de bonus que les ramassables doivent donner à l'équipe pendant l'étape. */
  forcedItem(team: Team): ItemKind | null {
    void team;
    return this.entered ? this.step?.setup?.pickup ?? null : null;
  }

  /** Réserve les ramassages du tutoriel à l'équipe et à l'étape prévues. */
  allowsPickup(team: Team): boolean {
    return !this.guide || (team === this.guide.team && this.forcedItem(team) !== null);
  }

  // --- Événements ---

  /** Transmet un retour de jeu existant ; les autres sont ignorés. */
  onFeedback(kind: string, team: Team, item?: ItemKind): void {
    const crash = kind === 'carDisabled' && this.drivesToEdge(team);
    if (FEEDBACK_EVENTS.has(kind)) this.emit({ kind: kind as ScenarioEventKind, team, ...(this.guide && item && { value: item }) });
    if (crash) {
      this.pauseGuide();
      this.actors.schedule(this.step?.actors);
    }
  }

  /** Réserve la sortie de piste dommageable à l’approche du bord dans l’exercice de réparation. */
  drivesToEdge(team: Team): boolean {
    return this.entered && this.guide?.team === team && this.step?.setup?.breakdown?.fromTrackEdge === true
      && !this.needDone(team, 'carDisabled');
  }

  /** Reconnaît les essais de direction et de pédale du pilote. */
  onPilotInput(team: Team, steer: number, throttle: number): void {
    if (steer <= -STEER_THRESHOLD) this.emit({ kind: 'steerLeft', team });
    if (steer >= STEER_THRESHOLD) this.emit({ kind: 'steerRight', team });
    if (this.rules.state.driveMode[team] === 'pedal' && throttle >= STEER_THRESHOLD) this.emit({ kind: 'pedalUsed', team });
  }

  /** Enregistre un événement et fait avancer les attentes des équipes concernées. */
  emit(event: ScenarioEvent): void {
    const sc = this.rules.state.scenario;
    const step = this.step;
    if (!sc || sc.finished || !step || !this.entered || this.guide?.pausedAt !== undefined) return;
    const by = event.by ?? (this.acting ? 'actor' : 'human');
    for (const team of TEAMS) {
      const mine = sc.teams[team];
      if (mine.done) continue;
      step.needs.forEach((need, i) => {
        const count = need.count ?? 1;
        if (mine.progress[i] >= count || !this.matches(need, event, team)) return;
        if (step.ordered && !step.needs.slice(0, i).every((n, j) => !this.applies(n, team) || mine.progress[j] >= (n.count ?? 1))) return;
        mine.progress[i]++;
        if (mine.progress[i] === count) this.record('need', team, `${event.kind}${event.value !== undefined ? ` ${event.value}` : ''} (${by})`);
      });
      // Une équipe sans attente propre ne valide rien par elle-même : elle n'est « faite » que par la règle d'entrée ou « Passer ».
      mine.done = step.needs.some(need => this.applies(need, team))
        && step.needs.every((need, i) => !this.applies(need, team) || mine.progress[i] >= (need.count ?? 1));
    }
    this.checkStep();
  }

  /** Dit si l'équipe a déjà rempli l'attente de cet événement dans l'étape courante. */
  needDone(team: Team, event: ScenarioEventKind): boolean {
    const step = this.step;
    if (!step) return true;
    const indices = step.needs.map((need, i) => (need.event === event ? i : -1)).filter(i => i >= 0);
    return indices.every(i => this.sc.teams[team].progress[i] >= (step.needs[i].count ?? 1));
  }

  /** Une attente ne concerne que l'équipe visée, ou les deux. */
  private applies(need: Need, team: Team): boolean {
    return (!this.guide || team === this.guide.team) && (!need.team || need.team === team);
  }

  /** Compare un événement à une attente du point de vue d'une équipe. */
  private matches(need: Need, event: ScenarioEvent, team: Team): boolean {
    if (!this.applies(need, team) || need.event !== event.kind) return false;
    if (need.value !== undefined && need.value !== event.value) return false;
    const by = need.by ?? (event.team ? 'self' : 'any');
    if (by === 'any') return true;
    return by === 'self' ? event.team === team : !!event.team && event.team !== team;
  }

  // --- Avancement ---

  /**
   * Passe à l'étape suivante dès que les équipes demandées ont rempli leurs attentes.
   * En démonstration, l'étape validée reste affichée VALIDATED_HOLD_MS ; `immediate` (« Passer ›») n'attend pas.
   */
  private checkStep(immediate = false): void {
    const step = this.step, sc = this.sc;
    if (!step || !this.entered) return;
    const finished = step.completion === 'both' ? sc.teams.A.done && sc.teams.B.done : sc.teams.A.done || sc.teams.B.done;
    if (!finished) return;
    if (immediate || !this.pacesSteps) return this.advance();
    if (sc.validated) return;
    sc.validated = true;
    this.after(VALIDATED_HOLD_MS, () => this.advance());
    this.rules.host.broadcastFull();
  }

  /** Vrai en démonstration, où les rôles simulés enchaînent vite ; les tutoriels du copilote s'arrêtent déjà d'eux-mêmes. */
  private get pacesSteps(): boolean { return this.mode === 'demo' && !this.guide; }

  /** Quitte l'étape terminée, puis entre dans la suivante ou clôt le scénario. */
  private advance(): void {
    const step = this.step!, sc = this.sc;
    sc.validated = undefined;
    this.record('complete', '', step.title);
    this.resumeGuide();
    leaveSetup(this.rules, this.setupFor(step));
    this.entered = false;
    this.timers.length = 0;
    sc.step++;
    const next = this.step;
    if (!next) {
      sc.finished = true;
      sc.question = null;
      this.guide?.pause();
      this.record('finish', '', this.def.title);
    } else {
      for (const team of TEAMS) sc.teams[team] = fresh(next.needs.length);
      this.enter();
    }
    this.rules.host.broadcastFull();
  }

  /** Marque l'entrée dans l'étape ; sa mise en place attend que la phase de jeu convienne. */
  private enter(): void {
    this.entered = false;
    this.sc.question = null;
    this.record('enter', '', this.step!.title);
    this.tryEnter();
  }

  /** Vérifie que la phase de jeu convient à l'étape, la prépare au besoin, puis applique sa mise en place. */
  private tryEnter(): void {
    const step = this.step;
    if (!step || this.entered) return;
    if (this.guide && !this.guide.prepare()) return;
    this.prepareStage(step);
    if (!this.stageReady(step)) return;
    this.entered = true;
    this.run(() => applySetup(this.rules, this.setupFor(step) ?? {}, (ms, run) => this.after(ms, run)));
    if (this.step !== step) return;
    if (step.guideStock) this.run(() => this.guide?.ensureStock(step.guideStock!));
    if (step.pauseBefore && !step.setup?.breakdown?.fromTrackEdge) this.pauseGuide();
    if (!step.setup?.breakdown?.fromTrackEdge) this.actors.schedule(step.actors, this.pacesSteps ? readingMs(step) : 0);
    if (step.question) this.sc.question = { ...step.question };
    this.rules.host.broadcastFull();
    // Quand les deux équipes doivent valider, celle sans attente propre à cette étape est validée d'emblée.
    for (const team of TEAMS) {
      if (step.completion === 'both' && step.needs.every(need => !this.applies(need, team))) this.sc.teams[team].done = true;
    }
    this.checkStep();
  }

  /** Cible la panne de l'exercice sur la voiture du poste guidé. */
  private setupFor(step: ScenarioStep): ScenarioStep['setup'] {
    const setup = step.setup;
    return this.guide && setup?.breakdown ? { ...setup, breakdown: { ...setup.breakdown, team: this.guide.team } } : setup;
  }

  /** Journalise l'arrêt pédagogique à côté des validations réelles. */
  private pauseGuide(): boolean {
    if (!this.guide?.pause()) return false;
    this.record('hold', this.guide.team, this.step!.title);
    return true;
  }

  /** Décale les actions encore programmées lorsque le joueur reprend la main. */
  private resumeGuide(): void {
    if (this.guide?.pausedAt === undefined) return;
    const delta = this.guide.resume();
    this.reconnectHold = false;
    for (const timer of this.timers) timer.at += delta;
    this.record('try', this.guide.team, this.step!.title);
  }

  /** Reprend avec la première commande attendue, sans faire perdre son geste au testeur. */
  resumeForInput(msg: ClientMessage, seat?: SeatId): boolean {
    const step = this.step;
    if (!this.entered || !step || !this.guide?.expects(step, msg, seat)) return false;
    this.resumeGuide();
    return true;
  }

  /** Amène la partie dans la phase voulue quand aucun humain n'a à la jouer. */
  private prepareStage(step: ScenarioStep): void {
    const phase = this.rules.state.phase;
    if (step.stage === 'setup') { if (phase === 'LOBBY') this.rules.enterSetup(); return; }
    if (!this.humanDraws && (phase === 'LOBBY' || phase === 'SETUP' || phase === 'MAP')) startPresetRace(this.rules);
  }

  /** Dit si la phase de jeu et les feux de départ permettent d'appliquer l'étape. */
  private stageReady(step: ScenarioStep): boolean {
    const { phase, sessionStartAt } = this.rules.state;
    if (step.stage === 'setup') return phase === 'SETUP';
    if (step.stage === 'map') return this.humanDraws ? phase === 'MAP' : phase === 'RACE';
    if (step.stage === 'ready') return phase === 'READY' && !presentingTrack(this.rules.state, this.rules.now);
    return phase === 'RACE' && this.rules.now >= sessionStartAt;
  }

  /** Appelé à chaque pas de simulation : mise en place différée, minuteries des acteurs et retours arrière. */
  tick(now: number): void {
    const sc = this.rules.state.scenario;
    if (!sc || sc.finished) return;
    if (this.rules.state.phase === 'PAUSED') {
      for (const timer of this.timers.filter(t => !t.paused)) timer.at += now - this.lastTick;
      this.lastTick = now;
      this.runDue(now, true);
      return;
    }
    this.lastTick = now;
    if (this.guide && this.entered) {
      if (!this.guide.connected && this.pauseGuide()) this.reconnectHold = true;
      else if (this.guide.connected && this.reconnectHold) this.resumeGuide();
    }
    this.tryEnter();
    if (!this.entered || this.guide?.pausedAt !== undefined) return;
    if (driftPractice(this.rules.state)) restoreCar(this.rules, 'A');
    this.runDue(now, false);
    this.keepRules();
    if (this.guide?.pausedAt !== undefined) return;
    this.run(() => this.actors.drive());
  }

  /**
   * Exécute les minuteries échues ; pendant la pause, seules celles prévues pour la pause.
   * Une minuterie peut changer d'étape et vider la liste : celles de l'ancienne étape encore échues sont alors abandonnées.
   */
  private runDue(now: number, paused: boolean): void {
    for (const timer of this.timers.filter(t => t.at <= now && (!paused || t.paused))) {
      const index = this.timers.indexOf(timer);
      if (index < 0) continue;
      this.timers.splice(index, 1);
      timer.run();
    }
  }

  /** Retour arrière automatique : si le contexte d'un geste disparaît, l'équipe reprend à l'attente indiquée. */
  private keepRules(): void {
    const step = this.step;
    if (!step?.keep) return;
    for (const rule of step.keep) {
      for (const team of TEAMS) {
        const mine = this.sc.teams[team];
        const holds = mine.progress[rule.from] > 0 && mine.progress[rule.until] < (step.needs[rule.until].count ?? 1);
        if (!holds || !keepViolated(this.rules, rule.rule, team)) continue;
        for (let i = rule.from; i < mine.progress.length; i++) mine.progress[i] = 0;
        mine.done = false;
        if (step.setup?.pickup) giveStock(this.rules, team, step.setup.pickup, false);
        if (step.guideStock) {
          this.run(() => this.guide?.ensureStock(step.guideStock!));
          this.pauseGuide();
        }
        this.record('relapse', team, `contexte perdu : ${rule.rule}`);
      }
    }
  }

  // --- Commandes de l'animateur et des équipes ---

  /** « Passer › » : valide l'étape pour l'équipe et le journalise avec l'étape, l'équipe et l'heure ; sur une étape déjà validée, passe à la suivante sans rien consigner. */
  skip(team: Team): void {
    if (driftScenario(this.rules.state)) return;
    const step = this.step, mine = this.sc.teams[team];
    if (!step || !this.entered || this.sc.finished || (this.guide && this.guide.team !== team)) return;
    if (this.sc.validated) return this.advance();
    this.record('skip', team, step.title);
    step.needs.forEach((need, i) => { if (this.applies(need, team)) mine.progress[i] = need.count ?? 1; });
    mine.done = true;
    this.checkStep(true);
    this.rules.host.broadcastFull();
  }

  /** Fixe le niveau d'aide donné à une équipe pour l'étape (0 : aucune aide, 4 : intervention technique). */
  setAid(team: Team, level: number): void {
    if (!Number.isInteger(level) || level < 0 || level > 4 || !this.step) return;
    this.sc.teams[team].aid = level;
    this.record('aid', team, `niveau ${level}`);
    this.rules.host.broadcastFull();
  }

  /** Consigne une observation de l'animateur, sans toucher au jeu. */
  note(text: string): void {
    if (typeof text === 'string' && text.trim()) this.record('note', '', text.trim().slice(0, NOTE_MAX));
  }

  /** Enregistre la réponse d'une équipe à la question de l'étape. */
  answer(team: Team, choice: number): void {
    const question = this.sc.question;
    if (!question || question.team !== team || !Number.isInteger(choice) || choice < 0 || choice >= question.choices.length) return;
    this.record('answer', team, `${question.id} → ${question.choices[choice]}`);
    this.emit({ kind: 'answer', team, value: choice });
  }

  /** Un geste a consommé le stock d'un autre : l'équipe voleuse est créditée, le propriétaire est prévenu sur son téléphone. */
  onStolen(owner: Team, thief: Team): void {
    this.notify(`${owner}-copilot`, 'Bonus volé : l’adversaire a fait le geste avant vous.');
    this.emit({ kind: 'itemStolen', team: thief });
  }

  /** Dépose un message ciblé sur un téléphone, à lire une fois (par exemple « bonus volé »). */
  notify(seat: SeatId, text: string): void {
    this.sc.notice[seat] = text;
    this.rules.host.broadcastFull();
  }

  /** Simule la perte ou le retour d'un téléphone quand aucun appareil ne peut le provoquer. */
  simulateSeat(team: Team, back: boolean): void {
    const seat: SeatId = `${team}-pilot`, seats = this.rules.state.seats;
    if (back) {
      seats[seat] = { taken: false, connected: false };
      this.emit({ kind: 'seatResumed', team, seat, by: 'actor' });
    } else {
      seats[seat] = { taken: true, connected: false, name: 'Démonstration' };
      this.emit({ kind: 'seatDisconnected', team, seat, by: 'actor' });
    }
    this.rules.host.broadcastFull();
  }

  /** Après la préparation, charge le circuit prédéfini quand personne ne le dessine ; renvoie vrai si c'est fait. */
  onSetupConfirmed(): boolean {
    if (this.guide) {
      this.tryEnter();
      return true;
    }
    this.emit({ kind: 'setupConfirmed' });
    if (this.humanDraws) return false;
    startPresetRace(this.rules);
    return true;
  }

  /** Arrête le scénario sans effacer le journal. */
  stop(): void {
    if (this.rules.state.scenario) this.record('stop', '', 'arrêt demandé');
    this.guide?.stop();
    this.timers.length = 0;
  }

  /** Journal complet au format CSV pour le téléchargement. */
  csv(): string { return scenarioLogCsv(this.log); }
}
