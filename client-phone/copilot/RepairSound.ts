/** Prépare et joue le son d'alerte en réponse aux gestes du téléphone. */
const CLIP = new URL('../audio/repair-alert.mp3', import.meta.url);

export class RepairSound {
  private context?: AudioContext;
  private audio?: AudioBuffer;
  private loading?: Promise<void>;

  get ready(): boolean { return this.context?.state === 'running' && this.audio !== undefined; }

  /** Réveille le contexte dans le geste d'origine et partage le chargement du MP3. */
  async unlock(): Promise<void> {
    const context = this.context ??= new AudioContext();
    const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
    this.loading ??= this.load(context).catch(error => { this.loading = undefined; throw error; });
    await Promise.all([resumed, this.loading]);
  }

  /** Décode une seule fois l'extrait servi avec le client mobile. */
  private async load(context: AudioContext): Promise<void> {
    const response = await fetch(CLIP);
    if (!response.ok) throw new Error('Son de réparation inaccessible');
    this.audio = await context.decodeAudioData(await response.arrayBuffer());
  }

  /** Joue immédiatement si le téléphone est prêt, sans mettre d'ancienne alerte en attente. */
  play(): boolean {
    if (this.context?.state !== 'running' || !this.audio) return false;
    const source = this.context.createBufferSource();
    source.buffer = this.audio;
    source.connect(this.context.destination);
    source.onended = () => source.disconnect();
    source.start();
    return true;
  }
}
