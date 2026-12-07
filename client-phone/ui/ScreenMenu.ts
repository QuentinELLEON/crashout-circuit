/** Ouvre les réglages au-dessus de l'interface, sans modifier sa disposition. */
import { actionButton } from './press.js';

let nextMenuId = 0;

export class ScreenMenu {
  readonly root = document.createElement('div');
  readonly body = document.createElement('div');
  private readonly dialog = document.createElement('dialog');

  constructor(...items: HTMLElement[]) {
    this.root.className = 'screen-menu';
    this.dialog.className = 'screen-menu-dialog';
    this.body.className = 'screen-menu-body';
    const heading = document.createElement('div');
    heading.className = 'screen-menu-heading';
    const title = document.createElement('h2');
    title.textContent = 'Réglages';
    title.id = 'screen-menu-' + ++nextMenuId;
    this.dialog.setAttribute('aria-labelledby', title.id);
    const close = actionButton('Fermer', () => this.close());
    heading.append(title, close);
    const open = actionButton('Réglages', () => {
      if (!this.dialog.open) this.dialog.showModal();
    }, 'screen-menu-trigger');
    open.setAttribute('aria-haspopup', 'dialog');
    this.dialog.append(heading, this.body);
    this.body.append(...items);
    this.root.append(open, this.dialog);
  }

  /** Rend le focus à la commande qui a ouvert le menu. */
  close(): void { if (this.dialog.open) this.dialog.close(); }

  onClose(callback: () => void): void { this.dialog.addEventListener('close', callback); }
}
