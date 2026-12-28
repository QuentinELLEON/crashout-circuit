/** Installe l'environnement du thème en dehors de la surface jouable. */
import { Group, type BufferGeometry, type Material, type Texture } from 'three';
import type { ThemeId } from '../../../server/protocol/theme.js';
import type { TrackGeometry, Vec2 } from '../../../server/types.js';
import { clearance, venuePlots, type Plot } from '../venue/layout.js';
import { Atmosphere, matrixVoid } from './atmosphere.js';
import { mayhemProp, scrapProp, toyProp, type Prop } from './props.js';
import { retroHorizon, retroProp } from '../retro/retroScenery.js';

export class ThemeStage {
  readonly root = new Group();
  private actors: { plot: Plot; prop: Prop; blocked: boolean }[] = [];
  private particles: Atmosphere | null = null;
  private matrix: Group | null = null;
  private horizon: Group | null = null;
  private lastTime = -1;

  build(track: TrackGeometry, theme: ThemeId): void {
    this.dispose();
    if (theme === 'classic') return;
    if (theme === 'neon') {
      this.matrix = matrixVoid();
      this.root.add(this.matrix);
      return;
    }
    const retro = theme === 'retro';
    if (retro) {
      this.horizon = retroHorizon();
      this.root.add(this.horizon);
    }
    const plots = venuePlots(track).filter(location => location.kind !== 'small').slice(0, retro ? 14 : 7);
    const factory = theme === 'scrap' ? scrapProp : theme === 'toy' ? toyProp : retro ? retroProp : mayhemProp;
    this.actors = plots.map((plot, index) => {
      const prop = factory(plot.kind, index);
      prop.root.position.set(plot.x, theme === 'scrap' ? -12 : theme === 'toy' ? -6 : 0, plot.y);
      prop.root.rotation.y = -plot.angle;
      this.root.add(prop.root);
      return { plot, prop, blocked: false };
    });
    if (theme === 'scrap' || theme === 'mayhem') {
      this.particles = new Atmosphere(theme, plots.slice(0, 4));
      this.root.add(this.particles.root);
    }
  }

  followRoad(track: TrackGeometry): void {
    for (const actor of this.actors) {
      const { plot } = actor;
      actor.blocked = clearance(plot.x, plot.y, track.centerline, track.widths) <= plot.radius + 4;
    }
  }

  /** Écarte les effets et accessoires lointains sur un appareil qui manque d'images par seconde. */
  setQuality(slow: boolean, at: Vec2): void {
    if (this.particles) this.particles.root.visible = !slow;
    if (this.horizon) this.horizon.visible = !slow;
    for (const { plot, prop, blocked } of this.actors) {
      prop.root.visible = !blocked && (!slow || Math.hypot(plot.x - at.x, plot.y - at.y) < 510);
    }
  }

  animate(time: number, reduced: boolean): void {
    const tick = reduced ? 0 : time;
    if (this.lastTime === tick) return;
    this.lastTime = tick;
    this.particles?.update(time, reduced);
    for (const { prop } of this.actors) prop.animate(tick);
    if (this.matrix) {
      for (let i = 0; i < this.matrix.children.length; i++) {
        this.matrix.children[i].position.y = Math.sin(tick * .0009 + i) * (reduced ? 0 : 11);
      }
    }
  }

  dispose(): void {
    const shapes = new Set<BufferGeometry>(), paints = new Set<Material>(), textures = new Set<Texture>();
    this.root.traverse(node => {
      if ('geometry' in node) shapes.add(node.geometry as BufferGeometry);
      // Un volume peut porter un matériau par face ; une animation peut aussi garder des images en réserve.
      if ('material' in node) for (const paint of [node.material as Material | Material[]].flat()) paints.add(paint);
      for (const spare of (node.userData.spareMaps ?? []) as Texture[]) textures.add(spare);
    });
    for (const shape of shapes) shape.dispose();
    for (const paint of paints) {
      if ('map' in paint && paint.map) textures.add(paint.map as Texture);
      paint.dispose();
    }
    for (const texture of textures) texture.dispose();
    this.root.clear();
    this.actors = [];
    this.particles = null;
    this.matrix = null;
    this.horizon = null;
    this.lastTime = -1;
  }
}
