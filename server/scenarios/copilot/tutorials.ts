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
    ? 'Tracez un segment en travers de la piste devant votre voiture. Relâchez pour poser le boost à cet angle. Un tracé court donne une zone plus courte.'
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
  return exercise('repair', 'Réparer ensemble', 'Après le choc au bord de la piste, maintenez Réparer avec votre pilote jusqu’au redémarrage.',
    [{ event: 'carDisabled' }, { event: 'repairDone' }], {
      demo: 'repair', setup: { breakdown: { gapMs: 0, fromTrackEdge: true } },
      text: { pilot: 'Après le choc, maintenez votre clé de réparation avec votre copilote.',
        copilot: 'Après le choc au bord de la piste, maintenez Réparer avec votre pilote jusqu’au redémarrage.' },
      actors: [{ who: 'pilot', action: 'repairPilot', until: 'repairDone' }],
      observe: ['Réaction au son, coordination et maintien des deux clés'],
    });
}

const mapObjects: ScenarioStep[] = [
  exercise('place-wall', 'Poser un mur', 'Touchez Mur à droite. Tracez un segment et relâchez. Le mur suit le trait jusqu’à sa longueur maximale.',
    [{ event: 'remotePlaced', value: 1 }], { setup: { clear: true } }),
  exercise('remove-wall', 'Retirer le mur', 'Touchez directement le mur posé sur la carte pour le remettre dans la réserve. Le même geste permet de retirer un pilier.',
    [{ event: 'remoteRemoved', value: 1 }]),
  exercise('make-arc', 'Relier deux piliers', 'Touchez Pilier 1 à droite, puis placez-le sur la carte. Le Pilier 2 est prêt. Touchez près du premier pour créer l’arc.',
    [{ event: 'remoteArc' }]),
];

/** Monte le scénario en conservant les exercices communs aux deux modes. */
function tutorial(accessible: boolean): ScenarioDefinition {
  const shoot = accessible
    ? exercise('shoot', 'Tirer depuis la carte',
      'Le lance-pierre est prêt. Partez de la piste, du terrain ou de la marge. Glissez dans la direction du tir et relâchez.',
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
