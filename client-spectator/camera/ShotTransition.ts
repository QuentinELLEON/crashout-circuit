/** Réalise un seul changement de plan pour la piste, la cabine et le ralenti. */
export type Feed = 'live' | 'replay' | 'booth' | 'finish';
export type Shot = { key: string; source: Feed };
type Cut = { at: number; duration: number; peak: number; from: number; switched: boolean };
type Picture = { hold: boolean; opacity: number; stinger: string };
const clear: Picture = { hold: false, opacity: 0, stinger: '' };
const ident: Record<Feed, string> = { live: 'Retour au direct', replay: 'Ralenti', booth: 'En cabine', finish: 'Arrivée' };

export class ShotTransition {
  private shown: Shot | null = null;
  private cut: Cut | null = null;
  private picture = clear;

  /** Retarde le départ du ralenti d'une demi-transition au plus. */
  get holding(): boolean { return this.picture.hold; }

  reset(): void {
    this.shown = this.cut = null;
    this.picture = clear;
  }

  /** Garde l'image sortante jusqu'à la couverture du changement de source. */
  frame(next: Shot, time: number, immediate: boolean): Picture {
    if (immediate || !this.shown) {
      this.reset();
      this.shown = next;
      return this.picture;
    }

    const changed = this.shown.key !== next.key || this.shown.source !== next.source;
    let cut = this.cut;
    if (changed && (!cut || cut.switched)) {
      const sourceChange = this.shown.source !== next.source;
      cut = this.cut = {
        at: time, duration: sourceChange ? 560 : next.source === 'replay' ? 280 : 200,
        peak: sourceChange ? 1 : Math.max(.45, this.picture.opacity),
        from: this.picture.opacity, switched: false,
      };
    }
    if (!cut) return this.picture = clear;
    const progress = Math.max(0, Math.min(1, (time - cut.at) / cut.duration));
    const stinger = cut.peak === 1 ? ident[next.source] : '';
    if (!cut.switched && progress >= .5) {
      this.shown = next;
      cut.switched = true;
    }
    if (progress === 1) {
      this.cut = null;
      return this.picture = clear;
    }
    const opacity = cut.switched ? cut.peak * ease(2 - 2 * progress)
      : cut.from + (cut.peak - cut.from) * ease(2 * progress);
    return this.picture = { hold: !cut.switched, opacity, stinger };
  }
}

function ease(progress: number): number {
  return (1 - Math.cos(Math.PI * progress)) / 2;
}
