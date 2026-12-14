/** Teste les retours sensoriels du copilote depuis un écran indépendant du salon. */
import { RepairSound } from './copilot/RepairSound.js';
import { requestVibration } from './copilot/pickupVibration.js';

const status = document.querySelector<HTMLElement>('#test-status')!;
const sound = new RepairSound();
const vibrationStatus = {
  accepted: 'Vibration demandée. Vérifie le mode vibreur du téléphone si tu ne sens rien.',
  refused: 'Vibration refusée. Garde la page au premier plan et réessaie.',
  unavailable: 'Ce navigateur ne prend pas en charge la vibration web.',
};
const audioButton = document.querySelector<HTMLButtonElement>('#test-audio')!;
audioButton.addEventListener('click', async () => {
  const unavailable = 'Lecture indisponible. Réessaie en gardant la page au premier plan.';
  status.textContent = 'Chargement du son…';
  audioButton.disabled = true;
  try {
    await sound.unlock();
    status.textContent = sound.play() ? 'Son d’alerte joué.' : unavailable;
  } catch {
    status.textContent = unavailable;
  } finally {
    audioButton.disabled = false;
  }
});
document.querySelector('#test-vibration')!.addEventListener('click', () => {
  status.textContent = vibrationStatus[requestVibration(500)];
});
