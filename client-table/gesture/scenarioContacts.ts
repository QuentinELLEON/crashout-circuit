/**
 * Contacts du menu SCÉNARIOS et des cartes de scénario : choix d'un scénario et du mode, « Passer › », réponse à une question, sortie.
 * Liens : client-table/ui/scenarioMenu.ts, client-table/ui/ScenarioOverlay.ts, client-table/gesture/contactDown.ts.
 * Fonctions appelées par onDown (client-table/gesture/contactDown.ts).
 */
import type { Vec2 } from '../../server/types.js';
import { START_SCENARIO_BUTTON } from '../renderer/rendererButtons.js';
import { scenarioMenuHit } from '../ui/scenarioMenu.js';
import { inScenarioCard, scenarioButtonAt } from '../ui/ScenarioOverlay.js';
import type { Contact } from './gestureTypes.js';
import type { GestureRecognizer } from './GestureRecognizer.js';

/** Traite un contact de l'accueil quand le menu est ouvert ou que le bouton SCÉNARIOS est touché ; renvoie vrai s'il est pris en charge. */
export function lobbyScenarioContact(recognizer: GestureRecognizer, contact: Contact, p: Vec2): boolean {
  const menu = recognizer.view.scenarioMenu;
  if (!menu.open) {
    const b = START_SCENARIO_BUTTON;
    if (p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) return false;
    contact.zone = 'result';
    menu.open = true;
    return true;
  }
  const target = scenarioMenuHit(p, menu.mode);
  contact.zone = target ? 'result' : 'rejected';
  if (target?.kind === 'scenario') { recognizer.send({ type: 'StartScenario', id: target.id, mode: menu.mode }); menu.open = false; }
  else if (target?.kind === 'mode') menu.mode = target.mode;
  else if (target?.kind === 'back') menu.open = false;
  return true;
}

/** Traite un contact pendant un scénario : bouton de la carte touché ou carte qui ne doit pas déclencher de geste de jeu. */
export function runningScenarioContact(recognizer: GestureRecognizer, contact: Contact, p: Vec2): boolean {
  const state = recognizer.state;
  if (!state?.scenario) return false;
  const button = scenarioButtonAt(state, p);
  if (button) {
    contact.zone = 'result';
    if (button.kind === 'skip') recognizer.send({ type: 'ScenarioControl', action: 'skip', team: button.team });
    else if (button.kind === 'answer') recognizer.send({ type: 'ScenarioAnswer', team: button.team, choice: button.choice });
    else recognizer.send({ type: 'ScenarioControl', action: 'stop' });
    return true;
  }
  if (!inScenarioCard(state, p)) return false;
  contact.zone = 'rejected';
  return true;
}
