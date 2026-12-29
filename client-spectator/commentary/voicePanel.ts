/** Relie l'écoute du banc d'essai à la même radio préparée qu'en course. */
import { radioPreview, type Line } from './commentaryLines.js';
import type { RadioNarrator } from './radio/RadioNarrator.js';

export function bindVoices(root: HTMLElement, narrator: RadioNarrator, onAudioChange: (enabled: boolean) => void,
  onPreview: (line: Line) => void): void {
  const toggle = root.querySelector<HTMLButtonElement>('#comment-audio')!;
  const audition = root.querySelector<HTMLButtonElement>('#comment-audition')!;
  const status = root.querySelector<HTMLElement>('#comment-voices-status')!;

  function update(): void {
    toggle.disabled = audition.disabled = !narrator.available;
    status.textContent = narrator.available ? '' : 'Lecture en sous-titres.';
    toggle.setAttribute('aria-pressed', String(narrator.enabled));
    toggle.textContent = narrator.enabled ? 'Couper la radio' : 'Activer les voix radio';
    onAudioChange(narrator.enabled);
  }

  function preview(line: Line, finished?: () => void): void {
    narrator.speak(line, finished);
    onPreview(line);
  }

  toggle.addEventListener('click', () => {
    if (narrator.enabled) narrator.mute();
    else if (narrator.enable()) preview(radioPreview[0]);
    update();
  });
  audition.addEventListener('click', () => {
    if (narrator.enable()) preview(radioPreview[0], () => preview(radioPreview[1]));
    update();
  });
  narrator.onAudioError = () => {
    update();
    status.textContent = 'Radio indisponible. Le commentaire continue en sous-titres.';
  };
  update();
}
