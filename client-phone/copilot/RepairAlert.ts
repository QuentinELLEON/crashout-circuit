/** Joue l'alerte de réparation en direct pour le copilote sur téléphone. */
import type { FeedbackMsg } from '../../server/types.js';
import { playerTeam } from '../../client-shared/seatLabels.js';
import type { PhoneSession } from '../session.js';
import { RepairSound } from './RepairSound.js';

export class RepairAlert {
  private room = '';
  private lastAt = -Infinity;

  constructor(private readonly session: PhoneSession, private readonly sound = new RepairSound()) {
    window.addEventListener('pointerup', this.prepare);
    window.addEventListener('keydown', this.prepare);
  }

  update(): void {
    if (this.room !== this.session.room) {
      this.room = this.session.room;
      this.lastAt = -Infinity;
    }
  }

  /** Filtre les événements en direct par équipe et ignore une seconde livraison du même signal. */
  onFeedback(msg: FeedbackMsg): void {
    const seat = this.session.seat;
    if (msg.kind !== 'carDisabled' || !seat || !this.isCopilot() || this.session.state?.phase !== 'RACE'
      || msg.team !== playerTeam(seat) || msg.t <= this.lastAt) return;
    this.lastAt = msg.t;
    if (!document.hidden) this.sound.play();
  }

  /** Prépare le son à partir d'un geste utilisateur. */
  private prepare = (): void => {
    if (!this.isCopilot() || document.hidden || this.sound.ready) return;
    void this.sound.unlock().catch(() => {});
  };

  private isCopilot(): boolean {
    return this.session.canPlay && !!this.session.seat?.endsWith('-copilot') && this.session.state?.phase !== 'RESULT';
  }
}
