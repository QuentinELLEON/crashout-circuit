/** Compose la carte plein écran et ses commandes périphériques. */
import type { PlacementControls } from './PlacementControls.js';

export function composePlacementDialog(dialog: HTMLDialogElement, settings: HTMLElement, exit: HTMLElement,
  canvas: HTMLCanvasElement, preview: HTMLElement, response: HTMLElement, controls: PlacementControls,
  rotate: HTMLElement, decisions: HTMLElement[]): HTMLElement {
  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.id = 'placement-title';
  title.textContent = 'Carte du copilote';
  const menuActions = document.createElement('div');
  menuActions.className = 'placement-header-actions';
  menuActions.append(exit, settings);
  header.append(title, menuActions);

  const actions = document.createElement('div');
  actions.className = 'placement-buttons placement-decisions';
  actions.append(...decisions);
  const guide = document.createElement('div');
  guide.className = 'placement-guide';
  const status = document.createElement('div');
  status.className = 'placement-status';
  status.append(controls.instruction, preview, response, controls.sensorStatus);
  const footer = document.createElement('footer');
  footer.className = 'placement-footer';
  const bottom = document.createElement('div');
  bottom.className = 'placement-bottom';
  controls.precision.classList.add('placement-precision');
  controls.precision.append(controls.sensor);
  footer.append(controls.precision, controls.zoom.root, actions);
  bottom.append(status, footer);
  dialog.append(header, rotate, guide, canvas, controls.tools, bottom);
  return guide;
}
