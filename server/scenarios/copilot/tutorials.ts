/**
 * Parcours guidés du copilote sur téléphone, avec les actions propres aux deux modes.
 * Liens : server/scenarios/ScenarioEngine.ts, client-phone/ui/ScenarioPanel.ts.
 */
import type { ItemKind } from '../../types.js';
import type { Need, ScenarioDefinition, ScenarioStep } from '../scenarioTypes.js';

/** Une action du copilote, présentée après un arrêt pédagogique. */
function exercise(
  id: string, title: string, text: string, needs: Need[], options: Partial<ScenarioStep> = {},
): ScenarioStep {
  return {
    id, title, stage: 'race', durationS: 45, completion: 'any', ordered: true, pauseBefore: true,
    text: { pilot: 'Laissez votre copilote essayer sa commande.', copilot: text },
    needs, aid: ['Relisez la consigne.', 'Montrez le bouton ou l’outil demandé.', text],
    observe: ['Action réussie et aide éventuelle'], ...options,
  };
}

/** Le ramassage se produit avec une voiture en mouvement, avant la consigne d'armement. */
function collect(item: ItemKind): ScenarioStep {
  const name = item === 'boost' ? 'boost' : 'lance-pierre';
  return exercise(`collect-${item}`, `Ramasser le ${name}`, `Attendez que votre voiture ramasse le ${name}.`, [{ event: 'pickup', value: item }], {
    pauseBefore: false, setup: { pickup: item },
    text: { pilot: `Roulez sur un ramassable de ${name}.`, copilot: `Attendez que votre voiture ramasse le ${name}.` },
    actors: [{ who: 'pilot', action: 'collect', afterMs: 300, until: 'pickup', retryMs: 6500 }],
    observe: ['Signal visuel et vibration du téléphone au ramassage'],
  });
}

/** L'armement doit provenir du bouton du téléphone. */
function arm(item: ItemKind): ScenarioStep {
  const name = item === 'boost' ? 'boost' : 'lance-pierre';
  return exercise(`arm-${item}`, `Armer le ${name}`, `Votre pilote a ramassé le ${name}. Touchez Bonus sur votre téléphone.`,
    [{ event: 'phoneArmed', value: item }], { demo: 'power', guideStock: { item, armed: false } });
}

/** Valide la pose propre au mode et l'accélération effective de la voiture alliée. */
function useBoost(accessible: boolean): ScenarioStep {
  const placement: Need = accessible ? { event: 'remotePlaced', value: 'boost' } : { event: 'boostGate' };
  const text = accessible
    ? 'Ouvrez Outils → Zone de boost. Tracez devant votre voiture sur la carte, puis confirmez.'
    : 'Posez deux doigts en travers de la piste, devant votre voiture.';
  return exercise('use-boost', 'Créer une zone de boost', text, [placement, { event: 'boostCrossed' }], {
    ...(!accessible && { demo: 'boost' as const }),
    guideStock: { item: 'boost', armed: true },
    keep: [{ rule: 'gate', from: 0, until: 1 }],
    observe: ['Position de la zone, passage de la voiture et accélération'],
  });
}

/** L'acteur, quand il tient le rôle pilote, maintient uniquement la clé du pilote. */
function repair(): ScenarioStep {
  return exercise('repair', 'Réparer ensemble', 'Maintenez Réparer en même temps que votre pilote jusqu’au redémarrage.',
    [{ event: 'repairDone' }], {
      demo: 'repair', setup: { breakdown: { gapMs: 0 } },
      text: { pilot: 'Maintenez votre clé de réparation avec votre copilote.', copilot: 'Maintenez Réparer en même temps que votre pilote jusqu’au redémarrage.' },
      actors: [{ who: 'pilot', action: 'repairPilot', until: 'repairDone' }],
      observe: ['Réaction au son, coordination et maintien des deux clés'],
    });
}

const mapObjects: ScenarioStep[] = [
  exercise('place-wall', 'Poser un mur', 'Dans Outils → Mur, tracez un segment sur la carte, puis confirmez.',
    [{ event: 'remotePlaced', value: 1 }], { setup: { clear: true } }),
  exercise('move-wall', 'Corriger et déplacer le mur', 'Essayez un emplacement sur la réserve ou au bord de la carte. Lisez le refus, puis déplacez le mur vers une zone valide et confirmez.',
    [{ event: 'wallPreviewRefused' }, { event: 'remoteMoved', value: 1 }]),
  exercise('make-arc', 'Relier deux piliers', 'Posez le Pilier 1, puis le Pilier 2 à proximité. Rapprochez-les si l’arc n’apparaît pas.',
    [{ event: 'remoteArc' }]),
];

/** Monte le scénario en conservant les exercices communs aux deux modes. */
function tutorial(accessible: boolean): ScenarioDefinition {
  const shoot = accessible
    ? exercise('shoot', 'Tirer depuis la carte',
      'Ouvrez Outils → Lance-pierre. Visez avec les commandes et confirmez, ou maintenez sur la carte, inclinez puis relâchez.',
      [{ event: 'remotePlaced', value: 'slingshot' }, { event: 'stoneImpact' }], { guideStock: { item: 'slingshot', armed: true } })
    : exercise('shoot', 'Tirer entre table et téléphone',
      'Posez deux doigts sur la table. De l’autre main, prenez Tirer l’élastique sur le téléphone. Attendez la confirmation, tirez puis relâchez.',
      [{ event: 'hybridShot' }, { event: 'stoneImpact' }], { guideStock: { item: 'slingshot', armed: true } });
  return {
    id: accessible ? 'T2' : 'T1', title: accessible ? 'Copilote · Mode accessibilité' : 'Copilote · Mode classique',
    summary: accessible ? 'Poser, réparer et viser depuis la carte du téléphone.' : 'Armer, réparer et jouer entre le téléphone et la table.',
    durationMin: accessible ? 7 : 4, devices: ['table', 'téléphone copilote'], notion: 'Coordination entre le téléphone et la table',
    start: 'race', drawCircuit: 'never', copilotTutorial: accessible ? 'accessible' : 'classic',
    steps: [
      collect('boost'), arm('boost'), useBoost(accessible), repair(),
      ...(accessible ? mapObjects : []),
      collect('slingshot'), arm('slingshot'), shoot,
    ],
  };
}

export const COPILOT_CLASSIC = tutorial(false);
export const COPILOT_ACCESSIBLE = tutorial(true);
