/**
 * Affiche les objets partagés et pilote leur annonce avant la pose sur la table.
 * Liens : CopilotAction.ts, server/tangibles/tangibles.ts.
 */
import type { GameState, SeatId } from '../../server/types.js';
import { TANGIBLES, type TangibleId } from '../../server/tangibles/tangibles.js';
import { actionButton } from '../ui/press.js';
import type { PhoneSession } from '../session.js';
import type { CopilotAction } from './CopilotAction.js';

export class TangibleCards {
  readonly root = document.createElement('section');
  private readonly cards;
  private readonly prompt = document.createElement('div');
  private readonly seconds = document.createElement('span');
  private readonly cancel;

  constructor(private readonly session: PhoneSession, private readonly seat: SeatId, private readonly action: CopilotAction) {
    this.root.className = 'tangible-cards';
    this.prompt.hidden = true;
    this.seconds.setAttribute('aria-hidden', 'true');
    this.cancel = actionButton('Annuler la pose', () => {
      const token = this.session.state?.tangiblePlacement?.token;
      this.action.run(() => this.session.send({ type: 'TangiblePlacementCancel' }),
        state => state.tangiblePlacement?.token !== token);
    });
    this.prompt.append('Posez l’objet sur la table avec deux doigts. ', this.seconds, this.cancel);
    this.cards = TANGIBLES.map(def => this.makeCard(def.id, def.kind === 'wall' ? def.name : `Pilier ${def.id - 1}`));
    this.root.append(this.prompt, ...this.cards.map(card => card.root));
  }

  /** Affiche la pose et les possibilités d'action selon l'état reçu de la table. */
  update(state: GameState, enabled: boolean): void {
    const pending = state.tangiblePlacement;
    const canCommand = enabled && !this.action.waiting;
    this.prompt.hidden = !pending;
    this.cancel.hidden = pending?.seat !== this.seat;
    this.cancel.disabled = !canCommand;
    const remaining = pending ? `${Math.max(0, Math.ceil((pending.expiresAt - this.session.sync.now()) / 1000))} s` : '';
    if (this.seconds.textContent !== remaining) this.seconds.textContent = remaining;
    for (const card of this.cards) {
      const staged = state.tangibles[card.id];
      const placed = staged?.status === 'placed';
      const detail = placed ? staged.active ? 'Posé · actif' : 'Posé · inactif' : 'Dans la réserve';
      if (detail !== card.status.textContent) card.status.textContent = detail;
      card.prepare.hidden = placed || state.tangiblePlacementMode !== 'touch';
      card.prepare.disabled = !canCommand || !!pending;
      card.control.hidden = card.remove.hidden = !placed;
      card.control.disabled = card.remove.disabled = !canCommand || pending?.id === card.id;
      const controlLabel = staged?.active ? 'Désactiver' : 'Activer';
      if (card.control.textContent !== controlLabel) card.control.textContent = controlLabel;
    }
  }

  /** Construit une carte d'objet qui garde les contrôles au même endroit. */
  private makeCard(id: TangibleId, name: string) {
    const root = document.createElement('article');
    const label = document.createElement('h3');
    const status = document.createElement('p');
    status.className = 'detail';
    label.textContent = name;
    const prepare = actionButton(`Annoncer · ${name}`, () => {
      this.action.run(() => this.session.send({ type: 'TangiblePrepare', id }),
        state => state.tangiblePlacement?.id === id && state.tangiblePlacement.seat === this.seat);
    });
    const control = actionButton('Activer', () => {
      const active = !this.session.state?.tangibles[id]?.active;
      this.action.run(() => this.session.send({ type: 'TangibleControl', id, action: active ? 'activate' : 'deactivate' }),
        state => state.tangibles[id]?.status === 'placed' && state.tangibles[id].active === active);
    });
    const remove = actionButton('Retirer', () => {
      this.action.run(() => this.session.send({ type: 'TangibleRemoved', id }),
        state => state.tangibles[id]?.status === 'parked');
    });
    remove.setAttribute('aria-label', `Retirer · ${name}`);
    const actions = document.createElement('div');
    actions.append(prepare, control, remove);
    root.append(label, status, actions);
    return { root, id, status, prepare, control, remove };
  }
}
