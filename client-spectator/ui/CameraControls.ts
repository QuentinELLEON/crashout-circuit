/**
 * Barre de caméras, sélecteur d'ambiance et bandeau de score du client spectateur.
 * Liens : server/types.ts, client-table/themes/themes.ts, client-spectator/spectatorState.ts.
 */
import type { Team } from '../../server/types.js';
import { THEMES, type ThemeId } from '../../client-table/themes/themes.js';
import type { CameraMode, SpectatorView } from '../spectatorState.js';

/** Actions utilisateur déclenchées par le bandeau et la barre de caméras. */
export interface CameraUiCallbacks {
  onSelectCamera(mode: CameraMode, team?: Team): void;
  onResetFree(): void;
  onThemeChange(theme: ThemeId | null): void;
}

/** Synchronise les boutons de caméra, le score des deux équipes et les aides visuelles. */
export class CameraControlsUI {
  private readonly menu = document.querySelector<HTMLDetailsElement>('#camera-menu')!;
  private readonly buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-cam-mode]')];
  private readonly recenter = document.getElementById('btn-recenter') as HTMLButtonElement;
  private readonly themeSelect = document.getElementById('theme-select') as HTMLSelectElement;
  private readonly hintEl = document.getElementById('cam-hint')!;
  private readonly label = document.getElementById('camera-label')!;
  private readonly dock = document.getElementById('emote-dock')!;
  private readonly rose = document.querySelector<HTMLElement>('.team-card.rose')!;
  private readonly timer = document.getElementById('timer-label')!;
  private readonly teamMeta = {
    A: {
      lap: document.getElementById('team-a-lap')!,
      hp: document.getElementById('team-a-hp') as HTMLElement,
    },
    B: {
      lap: document.getElementById('team-b-lap')!,
      hp: document.getElementById('team-b-hp') as HTMLElement,
    },
  };

  constructor(private readonly callbacks: CameraUiCallbacks, initialTheme: ThemeId | null) {
    this.themeSelect.add(new Option('Ambiance de la course', ''));
    for (const theme of THEMES) {
      const opt = document.createElement('option');
      opt.value = theme.id;
      opt.textContent = theme.name;
      this.themeSelect.append(opt);
    }
    this.themeSelect.value = initialTheme ?? '';
    this.themeSelect.addEventListener('change', () => callbacks.onThemeChange(this.themeSelect.value ? this.themeSelect.value as ThemeId : null));
    this.recenter.addEventListener('click', () => callbacks.onResetFree());

    for (const btn of this.buttons) {
      btn.addEventListener('click', () => {
        this.selectButton(btn);
        this.menu.open = false;
        this.menu.querySelector('summary')?.focus();
      });
    }
  }

  /** Parcourt les vues disponibles dans l'ordre du menu, en boucle. */
  step(direction: -1 | 1): void {
    const available = this.buttons.filter(btn => !btn.disabled && !btn.hidden);
    if (!available.length) return;
    const current = available.findIndex(btn => btn.getAttribute('aria-pressed') === 'true');
    const next = current < 0 ? (direction === 1 ? 0 : available.length - 1)
      : (current + direction + available.length) % available.length;
    this.selectButton(available[next]);
  }

  /** Transmet la vue et l'équipe associées au bouton. */
  private selectButton(btn: HTMLButtonElement): void {
    this.callbacks.onSelectCamera(btn.dataset.camMode as CameraMode, btn.dataset.camTeam as Team | undefined);
  }

  /** Indique le thème appliqué, y compris quand il suit le choix de la table. */
  setThemeName(id?: ThemeId): void {
    const current = THEMES.find(theme => theme.id === id);
    const automatic = this.themeSelect.options[0];
    const label = current && !this.themeSelect.value ? 'Ambiance de la course · ' + current.name : 'Ambiance de la course';
    if (automatic.textContent !== label) automatic.textContent = label;
  }

  /** Met à jour le bandeau HTML à partir de l'état courant sans recréer le DOM. */
  sync(view: SpectatorView): void {
    const state = view.state;
    const hasTrack = Boolean(state?.track);
    this.menu.hidden = this.dock.hidden = !hasTrack;
    this.rose.hidden = state?.soloTest === true;
    document.body.classList.toggle('has-race', hasTrack);
    this.recenter.hidden = view.mode !== 'free';

    for (const btn of this.buttons) {
      const mode = btn.dataset.camMode as CameraMode;
      const team = btn.dataset.camTeam as Team | undefined;
      btn.hidden = team === 'B' && state?.soloTest === true;
      btn.disabled = mode !== 'plan' && (!hasTrack || view.sceneFailed);
      const active = mode === view.mode && (!team || team === view.followTeam);
      if (active && this.label.textContent !== btn.textContent) this.label.textContent = btn.textContent;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    const hint = this.hintText(view);
    if (this.hintEl.textContent !== hint) this.hintEl.textContent = hint;

    const remaining = this.formatClock(view);
    if (this.timer.textContent !== remaining) this.timer.textContent = remaining;
    if (!state) return;
    for (const team of ['A', 'B'] as const) {
      const car = state.cars[team];
      const lap = Math.min(state.params.lapsToWin, car.lap + 1);
      const label = hasTrack ? `Tour ${lap}/${state.params.lapsToWin}` : 'Tour —';
      const meta = this.teamMeta[team];
      if (meta.lap.textContent !== label) meta.lap.textContent = label;
      meta.hp.style.width = `${Math.max(0, Math.min(100, 100 * car.hp / state.params.hpMax))}%`;
      meta.hp.parentElement!.title = car.disabled ? 'En panne' : `${Math.round(car.hp)} PV`;
    }
  }

  /** Calcule le temps restant affiché lorsque le chronomètre de séance est actif. */
  private formatClock(view: SpectatorView): string {
    const s = view.state;
    if (!s || s.phase !== 'RACE' || s.raceDeadline <= 0) return '';
    const now = view.now();
    if (s.sessionStartAt > now) return '';
    const rem = Math.max(0, Math.ceil((s.raceDeadline - now) / 1000));
    const mm = Math.floor(rem / 60);
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  /** Choisit le court conseil contextuel adapté à la caméra active. */
  private hintText(view: SpectatorView): string {
    const hasTrack = !!view.state?.track && ['READY', 'RACE', 'PAUSED', 'RESULT'].includes(view.state.phase);
    if (view.sceneStatus === 'module') return 'Moteur 3D introuvable · Rechargez après la compilation';
    if (view.sceneStatus === 'webgl') return 'WebGL indisponible · Vue 2D active';
    if (view.sceneStatus === 'render') return 'Erreur de rendu 3D · Vue 2D active';
    if (view.sceneStatus === 'loading') return 'Chargement 3D…';
    if (!hasTrack) return 'Vue globale en attente du circuit';
    if (view.mode === 'plan') return 'Cliquez sur une voiture pour son POV';
    if (view.mode === 'free') return 'ZQSD pour voler · ↑/↓ ou molette pour l’altitude · Ctrl pour ralentir · Glisser pour orienter';
    if (view.mode === 'pov') return `POV · Équipe ${view.followTeam === 'A' ? 'Cyan' : 'Rose'}`;
    if (view.mode === 'overview') return 'Circuit 3D · Vue d’ensemble';
    if (view.mode === 'director') return 'Plans de bord de piste et ralentis des incidents';
    if (view.mode === 'travelling') return 'Caméra de bord de piste · alternance automatique';
    return `TPS · Équipe ${view.followTeam === 'A' ? 'Cyan' : 'Rose'}`;
  }
}
