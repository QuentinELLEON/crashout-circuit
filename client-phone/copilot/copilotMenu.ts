/** Regroupe le mode, le gyroscope et les objets dans les réglages du copilote. */
import { ScreenMenu } from '../ui/ScreenMenu.js';
import { actionButton } from '../ui/press.js';

export function copilotMenu(mode: HTMLElement, gyro: HTMLElement, cards: HTMLElement): { screen: ScreenMenu; objectsButton: HTMLButtonElement } {
  const menu = new ScreenMenu();
  const choices = document.createElement('div');
  const objects = document.createElement('div');
  choices.className = objects.className = 'screen-menu-body';
  const open = actionButton('Objets de la table', () => {
    choices.hidden = true;
    objects.hidden = false;
    back.focus();
  });
  const reset = (): void => {
    choices.hidden = false;
    objects.hidden = true;
  };
  const back = actionButton('Retour aux réglages', () => {
    reset();
    open.focus();
  });
  choices.append(mode, gyro, open);
  objects.append(back, cards);
  menu.body.append(choices, objects);
  menu.onClose(reset);
  reset();
  return { screen: menu, objectsButton: open };
}
