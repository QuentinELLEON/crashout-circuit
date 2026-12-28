/** Capture la traction du téléphone sans afficher une seconde carte. */
import type { HybridSlingshot } from '../../server/protocol/hybridSlingshot.js';
import type { Vec2 } from '../../server/types.js';
import type { PhoneSession } from '../session.js';

const STREAM_MS = 50;
const CONFIRM_TIMEOUT_MS = 1500;
const CENTER = { x: 0, y: 0 };
type Pull = { pointer: number; id: number; start: Vec2; scale: number; drag: Vec2; confirmed: boolean; since: number };

export class SlingshotPull {
  readonly root = document.createElement('section');
  private readonly pad = document.createElement('div');
  private readonly status = document.createElement('p');
  private readonly power = document.createElement('progress');
  private armed = false;
  private fork?: HybridSlingshot;
  private pull: Pull | null = null;
  private stream?: ReturnType<typeof setInterval>;

  constructor(private readonly session: PhoneSession) {
    this.root.className = 'copilot-sling';
    this.root.hidden = true;
    this.pad.className = 'copilot-sling-pad';
    this.pad.setAttribute('aria-describedby', 'hybrid-sling-status');
    this.status.id = 'hybrid-sling-status';
    const title = document.createElement('h2');
    title.textContent = 'Lance-pierre';
    this.status.setAttribute('role', 'status');
    this.power.setAttribute('aria-label', 'Puissance du lance-pierre');
    this.power.max = 1;
    this.power.value = 0;
    this.pad.addEventListener('pointerdown', this.begin);
    this.pad.addEventListener('pointermove', this.move);
    this.pad.addEventListener('pointerup', this.release);
    this.pad.addEventListener('pointercancel', this.interrupt);
    this.pad.addEventListener('lostpointercapture', this.interrupt);
    this.pad.addEventListener('contextmenu', event => event.preventDefault());
    this.root.append(title, this.status, this.pad, this.power);
  }

  /** Affiche la confirmation avant d'envoyer une traction ou de permettre le tir. */
  update(classic: boolean, armed: boolean, fork?: HybridSlingshot): void {
    this.root.hidden = !classic;
    this.armed = classic && armed;
    this.fork = this.armed ? fork : undefined;
    const pull = this.pull;
    if (pull && (!this.fork || this.fork.id !== pull.id)) this.cancel();
    else if (pull && this.fork?.pouch && !pull.confirmed) {
      pull.confirmed = true;
      this.tick();
    }
    this.render();
  }

  /** Abandonne la prise au changement de page, à la pause ou à la perte du contact. */
  cancel(): void {
    if (!this.pull) return;
    this.session.send({ type: 'PhoneSlingshot', action: 'cancel', id: this.pull.id });
    this.finish();
  }

  /** Demande de figer la fourche et capture le doigt qui contrôle la poche. */
  private begin = (event: PointerEvent): void => {
    if (!this.fork || this.fork.pouch || this.pull || event.button !== 0) return;
    const { width, height } = this.pad.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    this.pull = { id: this.fork.id, pointer: event.pointerId, start: { x: event.clientX, y: event.clientY },
      scale: Math.min(width, height) * .5, drag: CENTER, confirmed: false, since: performance.now() };
    this.pad.setPointerCapture(event.pointerId);
    this.session.send({ type: 'PhoneSlingshot', action: 'start', id: this.fork.id });
    this.stream = setInterval(this.tick, STREAM_MS);
    this.render();
  };

  /** Mesure le recul depuis l'appui, quelle que soit la taille de l'écran. */
  private move = (event: PointerEvent): void => {
    const pull = this.pull;
    if (!pull || pull.pointer !== event.pointerId) return;
    const x = (event.clientX - pull.start.x) / pull.scale, y = (event.clientY - pull.start.y) / pull.scale;
    const length = Math.hypot(x, y), scale = Math.max(1, length);
    pull.drag = { x: x / scale, y: y / scale };
    const minimum = this.session.state?.params.slingMinPullPx ?? 0;
    const maximum = this.session.state?.params.slingMaxPullPx ?? 1;
    this.power.value = Math.max(0, (Math.min(1, length) * maximum - minimum) / Math.max(1, maximum - minimum));
  };

  /** Envoie la dernière position du doigt, même si elle n'a pas produit de pointermove. */
  private release = (event: PointerEvent): void => {
    const pull = this.pull;
    if (!pull || pull.pointer !== event.pointerId) return;
    if (!pull.confirmed) { this.cancel(); return; }
    this.move(event);
    this.session.send({ type: 'PhoneSlingshot', action: 'release', id: pull.id, drag: pull.drag });
    this.finish();
  };

  /** Une annulation système libère la prise sans valider le tir. */
  private interrupt = (event: PointerEvent): void => {
    if (this.pull?.pointer === event.pointerId) this.cancel();
  };

  /** Actualise la table et maintient la prise même quand le doigt reste immobile. */
  private tick = (): void => {
    const pull = this.pull;
    if (!pull) return;
    if (pull.confirmed) this.session.send({ type: 'PhoneSlingshot', action: 'aim', id: pull.id, drag: pull.drag });
    else if (performance.now() - pull.since >= CONFIRM_TIMEOUT_MS) this.cancel();
  };

  /** Libère le contact après l'envoi de la commande finale. */
  private finish(): void {
    const id = this.pull?.pointer;
    this.pull = null;
    clearInterval(this.stream);
    if (id !== undefined && this.pad.hasPointerCapture(id)) this.pad.releasePointerCapture(id);
    this.power.value = 0;
    this.render();
  }

  /** Guide l'appui suivant sans réécrire les annonces à chaque snapshot. */
  private render(): void {
    const available = !!this.fork && (!this.fork.pouch || !!this.pull);
    this.pad.setAttribute('aria-disabled', String(!available));
    this.pad.hidden = !this.armed;
    const label = available ? 'Tirer l’élastique' : '';
    if (this.pad.textContent !== label) this.pad.textContent = label;
    this.power.hidden = !this.pull;
    this.pad.classList.toggle('pulling', !!this.pull);
    const text = !this.armed ? 'Arme un lance-pierre pour activer cette zone.'
      : this.pull?.confirmed ? 'Tire, puis relâche pour lancer.'
      : this.pull ? 'Confirmation de la fourche…'
      : available ? 'Fourche prête. Pose un doigt ici.'
      : this.fork?.pouch ? 'Tir en cours…' : 'Pose deux doigts sur la table pour former la fourche.';
    if (this.status.textContent !== text) this.status.textContent = text;
  }
}
