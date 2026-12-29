/** Adapte deux rôles de commentaire aux voix françaises locales du navigateur. */
import type { Delivery, Line, VoiceRole } from './commentaryLines.js';

export type VoiceTiming = {
  line: Line; startedAt: number | null; boundary: { index: number; at: number } | null;
};

const pace: Record<VoiceRole, Record<Delivery, { rate: number; pitch: number }>> = {
  direct: { calm: { rate: .99, pitch: 1.04 }, live: { rate: 1.06, pitch: 1.09 }, strong: { rate: 1.1, pitch: 1.16 } },
  analyse: { calm: { rate: .94, pitch: .95 }, live: { rate: .99, pitch: .99 }, strong: { rate: 1.03, pitch: 1.04 } },
};

/** Favorise deux timbres distincts et réserve les éventuelles voix distantes aux essais hors du jeu. */
export function frenchVoices(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return voices.filter(voice => voice.localService && /^fr(?:[-_]|$)/i.test(voice.lang))
    .sort((a, b) => Number(b.lang === 'fr-FR') - Number(a.lang === 'fr-FR') || a.name.localeCompare(b.name, 'fr'));
}

export class BrowserNarrator {
  private readonly synth = window.speechSynthesis;
  private utterance: SpeechSynthesisUtterance | null = null;
  private watchdog = 0;
  timing: VoiceTiming | null = null;
  private preferred: Partial<Record<VoiceRole, string>> = {};
  enabled = false;
  onVoices = (): void => {};
  onAudioError = (): void => {};

  constructor() {
    try {
      this.preferred.direct = localStorage.getItem('crashout-comment-direct') ?? undefined;
      this.preferred.analyse = localStorage.getItem('crashout-comment-analyse') ?? undefined;
    } catch { /* Les choix restent utilisables dans la page. */ }
    this.synth?.addEventListener('voiceschanged', () => this.onVoices());
  }

  get speaking(): boolean { return this.utterance !== null; }
  get voices(): SpeechSynthesisVoice[] { return frenchVoices(this.synth?.getVoices() ?? []); }

  /** Récupère une voix mémorisée ou une valeur par défaut adaptée à la machine. */
  voice(role: VoiceRole, voices = this.voices): SpeechSynthesisVoice | undefined {
    const saved = voices.find(voice => voice.voiceURI === this.preferred[role]);
    if (saved) return saved;
    if (role === 'direct') return voices[0];
    return voices.find(voice => voice.voiceURI !== this.voice('direct', voices)?.voiceURI) ?? voices[0];
  }

  choose(role: VoiceRole, voiceURI: string): void {
    this.preferred[role] = voiceURI || undefined;
    try { localStorage.setItem('crashout-comment-' + role, voiceURI); } catch { /* Facultatif. */ }
  }

  /** Garde une seule réplique audio active, même si le navigateur n'envoie aucun événement de fin. */
  speak(line: Line, finished?: () => void): void {
    const voice = this.enabled && this.voice(line.role);
    if (!voice || !this.synth) return;
    this.stop();
    const utterance = this.utterance = new SpeechSynthesisUtterance(line.text);
    const timing = this.timing = { line, startedAt: null, boundary: null } as VoiceTiming;
    utterance.voice = voice;
    utterance.lang = voice.lang;
    Object.assign(utterance, pace[line.role][line.delivery]);
    const settle = (error: boolean): void => {
      if (this.utterance !== utterance) return;
      this.utterance = null;
      this.timing = null;
      window.clearTimeout(this.watchdog);
      if (error) {
        this.synth.cancel();
        this.onAudioError();
      } else finished?.();
    };
    utterance.onend = () => settle(false);
    utterance.onerror = () => settle(true);
    utterance.onstart = () => { if (this.utterance === utterance) timing.startedAt = performance.now(); };
    utterance.onboundary = event => {
      if (this.utterance === utterance) timing.boundary = { index: event.charIndex, at: performance.now() };
    };
    this.watchdog = window.setTimeout(() => settle(true), 9500);
    try { this.synth.speak(utterance); } catch { settle(true); }
  }

  stop(): void {
    window.clearTimeout(this.watchdog);
    if (!this.utterance) return;
    this.utterance = null;
    this.timing = null;
    this.synth?.cancel();
  }
}
