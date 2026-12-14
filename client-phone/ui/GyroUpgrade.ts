/** Affiche le passage vers la séance HTTPS et l’aide pour le certificat local. */
import type { PhoneSession } from '../session.js';

const LABEL = 'Activer le gyroscope en HTTPS';
const CERTIFICATE_HINT = 'Au premier accès, téléchargez et approuvez le certificat local.';

export class GyroUpgrade {
  readonly root = document.createElement('div');
  private readonly link = document.createElement('a');
  private readonly disabled = document.createElement('button');
  private readonly hint = document.createElement('p');
  private readonly certificate = document.createElement('a');

  constructor(beforeNavigate?: () => void) {
    this.root.className = 'gyro-setup';
    this.root.hidden = true;
    this.link.className = 'menu-link';
    this.link.rel = 'noreferrer';
    this.link.target = '_self';
    this.link.addEventListener('click', event => {
      const url = this.link.getAttribute('href');
      if (!url || event.defaultPrevented) return;
      event.preventDefault();
      beforeNavigate?.();
      location.assign(url);
    });
    this.disabled.type = 'button';
    this.disabled.disabled = true;
    this.disabled.textContent = LABEL;
    this.hint.className = 'detail';
    this.certificate.className = 'menu-link';
    this.certificate.href = '/certificat-local.cer';
    this.certificate.textContent = 'Télécharger le certificat local';
    this.root.append(this.link, this.disabled, this.hint, this.certificate);
  }

  /** Indique si le lien peut reprendre le poste sur la page HTTPS. */
  get available(): boolean { return Boolean(this.link.getAttribute('href')); }

  /** Garde le réglage visible pour le copilote et explique quand le lien est indisponible. */
  updateCopilot(session: PhoneSession): void {
    const confirmed = session.canPlay && !session.pending;
    const url = confirmed ? session.secureJoinUrl : '';
    const status = location.protocol === 'https:' ? 'La session est déjà en HTTPS. Sur la carte accessible, activez l’inclinaison dans « Viser avec les commandes ».'
      : !confirmed ? 'Le poste copilote doit être connecté pour passer en HTTPS.'
      : 'Aucune adresse HTTPS pour cette session. Demandez à l’hôte de lancer le jeu avec la commande npm run start:local.';
    this.update(url, LABEL, status);
  }

  /** Affiche le lien ou le bouton désactivé selon les accès annoncés par la séance. */
  update(url: string, label = LABEL, status = ''): void {
    this.root.hidden = !url && !status;
    this.link.hidden = this.certificate.hidden = !url;
    this.disabled.hidden = !!url;
    const href = this.link.getAttribute('href');
    if (!url && href !== null) this.link.removeAttribute('href');
    if (url && href !== url) this.link.setAttribute('href', url);
    if (this.link.textContent !== label) this.link.textContent = label;
    const hint = url ? CERTIFICATE_HINT : status;
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
  }
}
