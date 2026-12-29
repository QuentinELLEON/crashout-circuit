/** Diffuse les prises Piper prétraitées depuis un seul paquet, chargé à l'activation du son. */
import type { Line } from '../commentaryLines.js';
import { speechAt, type Clip, type VoiceTiming } from './clipTiming.js';
import catalog from './cabine-radio.json';

const packUrl = new URL('./cabine-radio.bin', import.meta.url).href;
const clips = catalog.clips as unknown as Record<string, Clip>;
const TIMEOUT_MS = 8500;

export class RadioNarrator {
  readonly available = typeof AudioContext === 'function';
  enabled = false;
  onAudioError = (): void => {};
  timing: VoiceTiming | null = null;
  private context: AudioContext | null = null;
  private pack: Promise<ArrayBuffer> | null = null;
  private playback: AudioBufferSourceNode | null = null;
  private current: Line | null = null;
  private generation = 0;
  private timeout = 0;

  get speaking(): boolean { return this.current !== null; }

  /** Ouvre la sortie audio dans le geste utilisateur, y compris sur téléphone. */
  enable(): boolean {
    if (!this.available) return false;
    try {
      this.context ??= new AudioContext();
      this.enabled = true;
      void this.context.resume().catch(() => this.fail());
      return true;
    } catch {
      this.fail();
      return false;
    }
  }

  mute(): void {
    this.enabled = false;
    this.stop();
  }

  /** Une phrase prioritaire coupe immédiatement la précédente, même pendant le téléchargement. */
  speak(line: Line, finished?: () => void): void {
    if (!this.enabled || !this.context) return;
    const clip = clips[line.role + ':' + line.text];
    this.stop();
    if (!clip) return;
    this.current = line;
    const token = this.generation;
    const [offset, length] = clip;
    let start = Infinity;
    const context = this.context;
    this.timing = { line, sample: () => speechAt(clip, (context.currentTime - start) * 1000, catalog.frameMs) };
    this.timeout = window.setTimeout(() => this.fail(), TIMEOUT_MS);
    this.pack ??= fetch(packUrl).then(async response => {
      if (!response.ok) throw new Error(String(response.status));
      return response.arrayBuffer();
    }).catch(error => {
      this.pack = null;
      throw error;
    });
    void this.pack.then(pack => token === this.generation
      ? context.decodeAudioData(pack.slice(offset, offset + length)) : null).then(buffer => {
      if (!buffer || token !== this.generation) return;
      const source = this.playback = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        if (token !== this.generation) return;
        this.stop();
        finished?.();
      };
      start = context.currentTime;
      source.start(start);
    }).catch(() => { if (token === this.generation) this.fail(); });
  }

  stop(): void {
    this.generation++;
    window.clearTimeout(this.timeout);
    this.current = this.timing = null;
    const source = this.playback;
    this.playback = null;
    if (!source) return;
    source.onended = null;
    try { source.stop(); } catch { /* La lecture a déjà pris fin. */ }
    source.disconnect();
  }

  private fail(): void {
    this.mute();
    this.onAudioError();
  }
}
