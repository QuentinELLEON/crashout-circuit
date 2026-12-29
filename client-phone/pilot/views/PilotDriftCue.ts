/** Rend la prise de table, la direction et la charge lisibles sans quitter le volant. */
import type { GameState, Team } from '../../../server/types.js';
import { DRIFT_CAR_STEP, driftPractice, driftScenario } from '../../../server/protocol/pilotDrift.js';
import { driftAvailable } from '../../../server/rules/gameplay/drift/driftAvailability.js';

export class PilotDriftCue {
  readonly root = document.createElement('div');
  private readonly label = document.createElement('p');
  private readonly meter = document.createElement('progress');

  constructor() {
    this.root.className = 'pilot-drift-cue';
    this.root.hidden = true;
    this.label.setAttribute('role', 'status');
    this.meter.max = 100;
    this.meter.setAttribute('aria-label', 'Charge du drift');
    this.root.append(this.label, this.meter);
  }

  /** Ne change pas le texte à chaque image pour garder les annonces vocales stables. */
  update(state: GameState, team: Team, now: number): void {
    const car = state.cars[team], drift = car.drift;
    const practice = team === 'A' && driftPractice(state);
    const live = state.phase === 'RACE' && now >= state.sessionStartAt;
    const training = team === 'A' && driftScenario(state), task = state.scenario;
    const validated = training && task?.validated && task.steps[task.step] === DRIFT_CAR_STEP;
    const success = live && (validated || (car.boostFrom === 'drift' && car.boostUntil > now));
    const turn = live && drift && drift.expiresAt > now ? drift : null;
    const grip = live && (car.driftGripUntil ?? 0) > now;
    const finished = driftScenario(state) && state.scenario?.finished === true;
    const label = success && !finished ? training ? 'Relance réussie !' : 'Relance drift réussie !'
      : turn ? turn.side < 0 ? '← Tourne à gauche · Garde le doigt posé' : 'Tourne à droite → · Garde le doigt posé'
      : grip ? 'Contact détecté sur la table · Glisse sur un côté'
      : practice && live ? driftAvailable(state, team, now) ? 'Cercle Cyan prêt · Pars de la voiture' : 'Attends le cercle Cyan autour de la voiture'
      : '';
    this.root.hidden = !label;
    const tone = success ? 'success' : turn ? 'turn' : grip ? 'grip' : 'ready';
    if (this.root.dataset.drift !== tone) this.root.dataset.drift = tone;
    if (this.label.textContent !== label) this.label.textContent = label;
    this.meter.hidden = !turn;
    const charge = Math.round((turn?.progress ?? 0) * 100);
    if (this.meter.value !== charge) this.meter.value = charge;
  }
}
