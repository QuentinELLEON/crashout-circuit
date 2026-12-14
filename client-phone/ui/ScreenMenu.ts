/** Ouvre les réglages au-dessus de l'interface, sans modifier sa disposition. */
import { actionButton } from './press.js';

let nextMenuId = 0;

export class ScreenMenu {
  readonly root = document.createElement('div');
  readonly body = document.createElement('div');
  private readonly dialog = document.createElement('dialog');
  private beforeOpen?: () => void;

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
    const open = actionButton('Réglages', () => this.open(), 'screen-menu-trigger');
    open.setAttribute('aria-haspopup', 'dialog');
    this.dialog.append(heading, this.body);
    this.body.append(...items);
    this.root.append(open, this.dialog);
  }

  /** Ouvre le menu après la préparation éventuelle de l’écran appelant. */
  open(): void {
    if (this.root.hidden || this.dialog.open) return;
    this.beforeOpen?.();
    this.dialog.showModal();
  }

  onOpen(callback: () => void): void { this.beforeOpen = callback; }

  /** Rend le focus à la commande qui a ouvert le menu. */
  close(): void { if (this.dialog.open) this.dialog.close(); }

  onClose(callback: () => void): void { this.dialog.addEventListener('close', callback); }
}
