/** Rend une seule scène WebGL à travers les différents cadrages de course. */
import { AmbientLight, BoxGeometry, Color, DirectionalLight, Fog, Mesh, MeshBasicMaterial,
  Group, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';
import type { BufferGeometry, Material, Texture } from 'three';
import type { RaceViewState } from '../../server/protocol/raceView.js';
import { isThemeId, type ThemeId } from '../../server/protocol/theme.js';
import type { Team, TrackGeometry, Vec2 } from '../../server/types.js';
import type { CarPose } from '../raceMap/objects2d.js';
import { CarModel } from './carModel.js';
import { chaseHeading, COCKPIT_FOG, followHeading, shotFor, type CameraMode, type CameraShot } from './cameras.js';
import { roadPaint, skyPaint, stipple } from './paint.js';
import { LOOKS } from './looks.js';
import { ThemeStage } from './ambience/ThemeStage.js';
import { terrainSurface } from './ambience/surfaces.js';
import { Venue } from './venue/Venue.js';
import { RaceObjects } from './RaceObjects.js';
import { RoadMesh } from './RoadMesh.js';
import { RETRO_PHONE_SIZE } from '../raceMap/retroPalette.js';
import { shorterAngle } from '../raceMap/raceFrames.js';

const CHASE_LAYER = 1;

export class RaceScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(49, 1, 2, 3700);
  private roadMaterials = roadPaint(LOOKS.classic);
  private readonly road = new RoadMesh(this.roadMaterials);
  private readonly venue = new Venue();
  private readonly stage = new ThemeStage();
  private readonly sun = new DirectionalLight(LOOKS.classic.light, 2.05);
  private theme: ThemeId = 'classic';
  private version = -1;
  private readonly objects = new RaceObjects();
  private readonly car = { A: new CarModel('A'), B: new CarModel('B') };
  private readonly projected = new Vector3();
  private readonly cockpitFog = new Fog(LOOKS.classic.fog, COCKPIT_FOG.near, COCKPIT_FOG.far);
  private readonly nose = new Group();
  private readonly nosePaint = new MeshBasicMaterial({ color: 0x203e43, fog: false });
  private sky = skyPaint(LOOKS.classic);
  private readonly clearSky = new Color(LOOKS.classic.sky);
  private readonly mobile = matchMedia('(pointer: coarse)').matches;
  private readonly ground;
  private width = 0;
  private height = 0;
  private pixelated = false;
  private slow = false;
  private frameTime = 0;
  private samples = 0;
  private elapsed = 0;
  private previousMode: CameraMode | null = null;
  private previousTeam: Team | null = null;
  private foreground: Team | null = null;
  private heading = 0;
  private lastStateTrack: TrackGeometry | null = null;
  private lastTrack: TrackGeometry['baseCenterline'] | null = null;
  private bounds = { center: { x: 960, y: 540 }, span: 1800 };

  constructor(private readonly canvas: HTMLCanvasElement, private readonly pixelRetro = false) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: 'low-power' });
    this.scene.background = this.clearSky;
    const ambient = new AmbientLight(0xdce9ff, 1.65);
    ambient.layers.enable(CHASE_LAYER);
    this.sun.layers.enable(CHASE_LAYER);
    this.scene.add(ambient);
    this.sun.position.set(-300, 440, 260);
    this.scene.add(this.sun, this.camera, this.road.group, this.venue.root, this.stage.root, this.objects.root, this.car.A.root, this.car.B.root);
    const texture = stipple(LOOKS.classic.ground, true);
    texture.repeat.set(110, 105);
    this.ground = new Mesh(new PlaneGeometry(6200, 6200), new MeshBasicMaterial({ map: texture }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(960, 0, 540);
    this.scene.add(this.ground);
    this.makeNose();
    this.camera.add(this.nose);
  }

  draw(state: RaceViewState, poses: Record<Team, CarPose>, mode: CameraMode | CameraShot, team: Team,
    now: number, reduced: boolean, steering?: number): boolean {
    const theme = isThemeId(state.theme) ? state.theme : 'scrap';
    if (!state.track || !this.resize(this.pixelRetro && theme === 'retro')) return false;
    const delta = this.profile();
    this.updateTrack(state.track, state.trackVersion, theme);
    const look = LOOKS[this.theme];
    const cockpit = mode === 'cockpit';
    this.scene.fog = cockpit ? this.cockpitFog : null;
    this.scene.background = cockpit ? this.sky : this.clearSky;
    this.clearSky.set(look.sky);
    const shot = this.cameraShot(mode, poses[team], team, reduced, state.track);
    this.camera.position.set(...shot.eye);
    this.camera.up.set(0, shot.top ? 0 : 1, shot.top ? -1 : 0);
    this.camera.lookAt(...shot.target);
    const near = shot.top ? 32 : cockpit ? 2 : 8;
    const stretch = !reduced && !this.slow && this.pixelRetro && state.phase === 'RACE' && !state.cars[team].disabled
      ? Math.max(0, Math.min(1, (state.cars[team].boostUntil - now) / 460)) : 0;
    const fov = shot.fov + stretch * 5;
    if (this.camera.fov !== fov || this.camera.far !== shot.far || this.camera.near !== near) {
      this.camera.fov = fov;
      this.camera.far = shot.far;
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
    this.nose.visible = cockpit;
    this.nosePaint.color.set(team === 'A' ? 0x457f89 : 0x9b4f68);
    this.setForeground(mode === 'chase' ? team : null);
    this.updateCars(state, poses, cockpit ? team : null, now, reduced || this.slow, delta, steering);
    this.objects.update(state, now, reduced || this.slow);
    this.stage.setQuality(this.slow, poses[team].pos);
    this.venue.animate(now, reduced || this.slow);
    this.stage.animate(now, reduced || this.slow);
    const pulse = this.roadMaterials.energy.map;
    if (pulse) pulse.offset.x = reduced || this.slow ? 0 : (now / 1450) % 1;
    const roadPattern = this.theme === 'retro' ? this.roadMaterials.road.map : null;
    if (roadPattern) roadPattern.offset.x = reduced || this.slow ? 0 : (Math.floor(now / 90) % 3 - 1) / 128;
    this.renderer.render(this.scene, this.camera);
    if (this.foreground) this.renderChaseCar();
    return true;
  }

  /** Position à l'écran au-dessus de la voiture visée ou du capot en vue embarquée. */
  projectCar(team: Team): Vec2 | null {
    const car = this.car[team].root;
    const point = this.projected;
    if (car.visible) point.set(car.position.x, car.position.y + 18, car.position.z);
    else if (this.nose.visible && this.previousTeam === team) {
      point.set(0, -2.4, -6.6).applyMatrix4(this.camera.matrixWorld);
    } else return null;
    point.project(this.camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) return null;
    return { x: (point.x + 1) * this.canvas.clientWidth / 2, y: (1 - point.y) * this.canvas.clientHeight / 2 };
  }

  /** Les caméras embarquées lissent le cap, la caméra libre fournit sa propre pose. */
  private cameraShot(mode: CameraMode | CameraShot, pose: CarPose, team: Team, reduced: boolean, track: TrackGeometry): CameraShot {
    if (typeof mode !== 'string') {
      this.previousMode = null;
      return mode;
    }
    if (reduced || this.previousMode !== mode || this.previousTeam !== team) this.heading = pose.angle;
    this.heading = followHeading(this.heading, pose.angle, mode === 'cockpit' ? .5 : .12);
    this.previousMode = mode;
    this.previousTeam = team;
    const aim = mode === 'chase' && !reduced ? chaseHeading(track, pose.pos, this.heading) : this.heading;
    return shotFor(mode, pose.pos, aim, this.bounds);
  }

  /** Place la carrosserie suivie seule dans une couche de premier plan. */
  private setForeground(team: Team | null): void {
    if (team === this.foreground) return;
    if (this.foreground) this.car[this.foreground].body.traverse(part => part.layers.set(0));
    if (team) this.car[team].body.traverse(part => part.layers.set(CHASE_LAYER));
    this.foreground = team;
  }

  /** Dessine la voiture suivie sur l'image du circuit tout en conservant la profondeur de sa carrosserie. */
  private renderChaseCar(): void {
    const background = this.scene.background;
    this.camera.layers.set(CHASE_LAYER);
    this.scene.background = null;
    this.renderer.autoClear = false;
    try {
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
    } finally {
      this.renderer.autoClear = true;
      this.scene.background = background;
      this.camera.layers.set(0);
    }
  }

  dispose(): void {
    this.venue.dispose();
    this.stage.dispose();
    this.objects.dispose();
    this.sky.dispose();
    const materials = new Set<Material>(Object.values(this.roadMaterials)), textures = new Set<Texture>();
    const geometries = new Set<BufferGeometry>();
    this.scene.traverse(node => {
      if (!(node instanceof Mesh)) return;
      geometries.add(node.geometry);
      (Array.isArray(node.material) ? node.material : [node.material]).forEach(material => materials.add(material));
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      if ('map' in material && material.map) textures.add(material.map as Texture);
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
  }

  private makeNose(): void {
    const trim = new MeshBasicMaterial({ color: 0x212b31, fog: false });
    const stripe = new MeshBasicMaterial({ color: 0xe4e7da, fog: false });
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, material: MeshBasicMaterial) => {
      const box = new Mesh(new BoxGeometry(w, h, d), material);
      box.position.set(x, y, z);
      this.nose.add(box);
    };
    part(2.8, .35, 4.1, 0, -3.8, -6.6, this.nosePaint);
    part(3.8, .30, 1.9, 0, -3.85, -4.75, trim);
    part(.3, .035, 2.6, 0, -3.6, -7.38, stripe);
    part(5.4, .17, .65, 0, -3.97, -8.65, trim);
  }

  private updateCars(state: RaceViewState, poses: Record<Team, CarPose>, hidden: Team | null,
    now: number, reduced: boolean, delta: number, steering?: number): void {
    for (const team of ['A', 'B'] as const) {
      const model = this.car[team], pose = poses[team], car = state.cars[team];
      model.root.visible = team !== hidden && (team === 'A' || !state.soloTest);
      model.root.position.set(pose.pos.x, 0, pose.pos.y);
      model.root.rotation.y = -pose.angle;
      const rolling = !reduced && this.foreground === team && !car.disabled;
      const curve = steering ?? Math.max(-1, Math.min(1, shorterAngle(this.heading, pose.angle) / .16));
      const lean = this.theme === 'retro' ? Math.round(curve * 2) / 2 : curve;
      model.body.rotation.x = rolling ? lean * Math.PI / 22.5 : 0;
      const animated = !reduced && state.phase === 'RACE';
      if (model.root.visible) model.animate(car.speed, car.disabled, animated ? delta : 0, animated && car.boostUntil > now, now);
    }
  }

  private updateTrack(track: TrackGeometry, version: number, theme: ThemeId): void {
    const changed = this.theme !== theme;
    if (changed) this.repaint(theme);
    if (this.version === version && !changed) return;
    this.road.update(track, version);
    const newCourse = !this.lastTrack || this.lastTrack.length !== track.baseCenterline.length
      || this.lastTrack.some((p, i) => p.x !== track.baseCenterline[i].x || p.y !== track.baseCenterline[i].y);
    if (newCourse || changed) {
      if (theme === 'classic') this.venue.build(track);
      this.stage.build(track, theme);
    }
    this.venue.root.visible = theme === 'classic';
    this.lastTrack = track.baseCenterline;
    this.lastStateTrack = track;
    if (theme === 'classic') this.venue.followRoad(track);
    this.stage.followRoad(track);
    this.version = version;
    this.updateBounds(track);
  }

  private repaint(theme: ThemeId): void {
    const look = LOOKS[theme];
    this.theme = theme;
    this.sun.color.set(look.light);
    this.cockpitFog.color.set(look.fog);
    this.sky.dispose();
    this.sky = skyPaint(look, theme);
    for (const model of Object.values(this.car)) model.setTheme(theme);
    for (const material of Object.values(this.roadMaterials)) {
      material.map?.dispose();
      material.dispose();
    }
    this.roadMaterials = roadPaint(look, theme);
    this.road.repaint(this.roadMaterials, theme);
    this.ground.material.map?.dispose();
    const texture = terrainSurface(theme) ?? stipple(look.ground, look.bands);
    if (theme === 'retro') texture.repeat.set(48, 48);
    else texture.repeat.set(theme === 'toy' ? 19 : 110, theme === 'toy' ? 36 : 105);
    this.ground.visible = theme !== 'neon';
    this.ground.position.y = theme === 'scrap' ? -12 : theme === 'toy' ? -6 : 0;
    this.ground.material.map = texture;
  }

  private updateBounds(track: TrackGeometry): void {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const edge of [track.outerEdge, track.innerEdge]) for (const p of edge) {
      left = Math.min(left, p.x); right = Math.max(right, p.x);
      top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
    }
    this.bounds = { center: { x: (left + right) / 2, y: (top + bottom) / 2 },
      span: Math.max(350, bottom - top, (right - left) / this.camera.aspect) + 150 };
  }

  private resize(pixelated: boolean): boolean {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return false;
    if (w !== this.width || h !== this.height || pixelated !== this.pixelated) {
      this.width = w;
      this.height = h;
      this.pixelated = pixelated;
      this.canvas.style.imageRendering = pixelated ? 'pixelated' : '';
      this.renderer.setPixelRatio(pixelated ? 1 : Math.min(devicePixelRatio, 2) * (this.slow ? .5 : this.mobile ? .75 : 1));
      this.renderer.setSize(pixelated ? RETRO_PHONE_SIZE.width : w, pixelated ? RETRO_PHONE_SIZE.height : h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.lastStateTrack) this.updateBounds(this.lastStateTrack);
    }
    return true;
  }

  private profile(): number {
    const t = performance.now(), dt = t - this.frameTime;
    this.frameTime = t;
    if (dt > 120) {
      this.elapsed = this.samples = 0;
      return 0;
    }
    this.elapsed += dt;
    this.samples++;
    if (!this.slow && this.elapsed >= 2000) {
      this.slow = this.elapsed / this.samples > 28;
      this.elapsed = this.samples = 0;
      if (this.slow) this.width = 0;
    }
    return dt / 1000;
  }
}
