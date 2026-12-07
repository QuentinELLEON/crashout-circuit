/** Compose la carte plein écran et ses commandes périphériques. */
import type { PlacementControls } from './PlacementControls.js';

export function composePlacementDialog(dialog: HTMLDialogElement, tools: HTMLDetailsElement, settings: HTMLElement, exit: HTMLElement,
  canvas: HTMLCanvasElement, preview: HTMLElement, response: HTMLElement, controls: PlacementControls,
  decisions: HTMLElement[]): { summary: HTMLElement; guide: HTMLElement } {
  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.id = 'placement-title';
  title.textContent = 'Carte du copilote';
  tools.className = 'placement-tools';
  const summary = document.createElement('summary');
  summary.textContent = 'Outils';
  tools.append(summary, controls.tools);
  const menuActions = document.createElement('div');
  menuActions.className = 'placement-header-actions';
  menuActions.append(settings, exit);
  header.append(title, tools, menuActions);

  const actions = document.createElement('div');
  actions.className = 'placement-buttons placement-decisions';
  actions.append(...decisions);
  const guide = document.createElement('div');
  guide.className = 'placement-guide';
  guide.append(controls.instruction, controls.sensor, preview, response);
  controls.precision.classList.add('placement-precision');
  dialog.append(header, canvas, guide, actions, controls.precision);
  return { summary, guide };
}
