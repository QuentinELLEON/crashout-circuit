/** Relie les commandes d'écoute et de choix des timbres à la synthèse locale. */
import type { BrowserNarrator } from './BrowserNarrator.js';
import type { Line, VoiceRole } from './commentaryLines.js';

export function bindVoices(root: HTMLElement, narrator: BrowserNarrator, onAudioChange: (enabled: boolean) => void,
  onPreview: (line: Line) => void): void {
  const toggle = root.querySelector<HTMLButtonElement>('#comment-audio')!;
  const audition = root.querySelector<HTMLButtonElement>('#comment-audition')!;
  const status = root.querySelector<HTMLElement>('#comment-voices-status')!;
  const selects = { direct: root.querySelector<HTMLSelectElement>('#voice-direct')!,
    analyse: root.querySelector<HTMLSelectElement>('#voice-analyse')! };
  const roles: VoiceRole[] = ['direct', 'analyse'];

  function update(): void {
    const voices = narrator.voices;
    for (const role of roles) {
      const select = selects[role];
      select.replaceChildren(...voices.map(voice => new Option(voice.name, voice.voiceURI)));
      select.value = narrator.voice(role, voices)?.voiceURI ?? '';
      select.disabled = voices.length === 0;
    }
    toggle.disabled = audition.disabled = voices.length === 0;
    status.textContent = voices.length === 0 ? 'Lecture en sous-titres. Aucune voix française locale détectée.'
      : voices.length === 1 ? 'Une voix française disponible. Les deux rôles se distinguent par leur rythme.'
      : 'Choisissez deux voix françaises de cet appareil.';
    toggle.setAttribute('aria-pressed', String(narrator.enabled));
    toggle.textContent = narrator.enabled ? 'Couper les voix' : 'Activer les voix';
    onAudioChange(narrator.enabled);
  }

  for (const role of roles) selects[role].addEventListener('change', () => { narrator.choose(role, selects[role].value); update(); });
  toggle.addEventListener('click', () => {
    narrator.enabled = !narrator.enabled;
    if (!narrator.enabled) narrator.stop();
    else narrator.speak({ role: 'direct', delivery: 'calm', text: 'Le commentaire est activé.' });
    update();
  });
  audition.addEventListener('click', () => {
    narrator.enabled = true;
    const direct: Line = { role: 'direct', delivery: 'strong', text: 'Oh, la relance de Cyan ! Ça se joue au prochain virage.' };
    const analyse: Line = { role: 'analyse', delivery: 'calm', text: 'Rose reste au contact. Il va falloir tenir la trajectoire.' };
    narrator.speak(direct, () => { narrator.speak(analyse); onPreview(analyse); });
    onPreview(direct);
    update();
  });
  narrator.onVoices = update;
  narrator.onAudioError = () => {
    narrator.enabled = false;
    update();
    status.textContent = 'Lecture audio interrompue. Le commentaire continue en sous-titres.';
  };
  update();
}
