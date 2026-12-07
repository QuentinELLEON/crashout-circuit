/** Relie les parcours d’essai au salon et actualise les adresses quand le réseau change. */
import { readSession, spectatorUrl } from '../client-shared/sessionInfo.js';

const status = document.querySelector<HTMLElement>('#test-status')!;
let pending = false;

function showStatus(message: string): void {
  if (status.textContent !== message) status.textContent = message;
}

/** Charge les liens adaptés au navigateur qui affiche le menu. */
async function refreshLinks(): Promise<void> {
  if (pending) return;
  pending = true;
  try {
    const session = await readSession();
    const play = '/play?room=' + encodeURIComponent(session.room) + '&seat=A-pilot';
    const candidates = session.secureBaseUrls ?? [];
    const base = candidates.find(url => new URL(url).hostname === location.hostname) ?? candidates[0];
    const gyro = play + '&input=gyro';
    const paths = {
      'try-gyro': isSecureContext ? gyro : base ? new URL(gyro, base).href : undefined,
      'try-touch': play + '&input=touch',
      'try-pc': play + '&keyboard=1',
      'try-watch': spectatorUrl(session),
    };
    for (const [id, path] of Object.entries(paths)) {
      const link = document.querySelector<HTMLAnchorElement>('#' + id)!;
      if (path && link.getAttribute('href') !== path) link.href = path;
      if (link.hidden !== !path) link.hidden = !path;
    }
    showStatus('Une place pilote. Tu peux regarder la même course sur un deuxième écran.');
  } catch {
    showStatus('Connexion au serveur de test interrompue. Nouvelle tentative en cours…');
  } finally {
    pending = false;
  }
}

void refreshLinks();
window.setInterval(() => { if (!document.hidden) void refreshLinks(); }, 3500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshLinks(); });
