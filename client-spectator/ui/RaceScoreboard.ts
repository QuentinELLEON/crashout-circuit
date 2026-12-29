/** Actualise le compteur de tours partagé par les deux vues spectateur. */
import type { RaceViewState } from '../../server/protocol/raceView.js';

export class RaceScoreboard {
  private readonly roseCard = document.getElementById('team-b-card')!;
  private readonly laps = { A: document.getElementById('team-a-lap')!, B: document.getElementById('team-b-lap')! };

  /** Affiche le tour en cours et masque l'équipe Rose en solo. */
  sync(state: RaceViewState | null): void {
    this.roseCard.hidden = state?.soloTest === true;
    for (const team of ['A', 'B'] as const) {
      const label = this.label(state, team);
      if (this.laps[team].textContent !== label) this.laps[team].textContent = label;
    }
  }

  /** Au résultat, affiche le nombre terminé au lieu du numéro du tour en cours. */
  private label(state: RaceViewState | null, team: 'A' | 'B'): string {
    if (!state?.track) return 'Tour —';
    const { lapsToWin } = state.params, lap = state.cars[team].lap;
    if (state.phase === 'RESULT') return `${lap}/${lapsToWin} tours`;
    return `Tour ${Math.min(lapsToWin, lap + 1)}/${lapsToWin}`;
  }
}
