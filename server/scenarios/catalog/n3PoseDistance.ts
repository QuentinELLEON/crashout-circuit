/**
 * N3 · Du téléphone à la piste : pose à distance d'un mur depuis le téléphone du copilote, déplacement, refus expliqué, effet sur l'adversaire.
 * Notions : transfert entre appareils, aperçu privé puis effet public, continuité temporelle.
 * Le catalogue prévoyait un arbitrage entre deux copilotes visant le même pilier : le code n'en a pas, il est remplacé par un refus de pose.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N3), server/rules/gameplay/remotePlacement.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N3: ScenarioDefinition = {
  id: 'N3',
  title: 'Du téléphone à la piste',
  summary: 'Le copilote cyan pose puis déplace un mur depuis son téléphone ; un refus est expliqué ; la voiture rose le touche.',
  durationMin: 4,
  devices: ['table', 'téléphone copilote cyan (accessibilité activée)', 'téléphone pilote rose'],
  notion: 'Transfert entre appareils, aperçu privé puis effet public, continuité temporelle',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n3-pose', title: 'Poser le mur à distance', stage: 'race', durationS: 90, completion: 'any',
      text: { pilot: 'Gardez votre voiture en piste.', copilot: 'Sur votre téléphone, choisissez le mur, visez sur la vue du circuit et confirmez.' },
      byTeam: { B: { copilot: 'Regardez la table : un mur va apparaître devant votre voiture.' } },
      demo: 'wall',
      setup: { clear: true },
      needs: [{ event: 'remotePlaced', team: 'A' }],
      actors: [{ who: 'copilot', action: 'remotePlace', team: 'A', afterMs: 2000 }],
      aid: ['Le mur se pose depuis le téléphone.', 'Ouvrez le panneau de pose sur votre téléphone.', 'Touchez la vue du circuit puis confirmez.'],
      observe: ['Regards table ↔ téléphone', 'Erreurs de geste sur petit écran'],
    },
    {
      id: 'n3-deplace', title: 'Déplacer le mur', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Gardez votre voiture en piste.', copilot: 'Déplacez le mur : la table suit.' },
      needs: [{ event: 'remoteMoved', team: 'A' }],
      actors: [{ who: 'copilot', action: 'remotePlace', value: 'move', team: 'A', afterMs: 2000 }],
      aid: ['Le mur peut être repositionné.', 'Visez un autre endroit de la vue du circuit.', 'Touchez un autre endroit puis confirmez.'],
      observe: ['Le délai de la table est-il perçu ?'],
    },
    {
      id: 'n3-refus', title: 'Un refus expliqué', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Gardez votre voiture en piste.', copilot: 'Essayez de poser le mur hors de la piste autorisée : la raison du refus s’affiche.' },
      needs: [{ event: 'remoteRefused', team: 'A' }],
      actors: [{ who: 'system', action: 'emit', value: 'remoteRefused', team: 'A', afterMs: 2000 }],
      aid: ['Une pose peut être refusée.', 'Visez en dehors de la zone permise.', 'Touchez le bord de la table puis confirmez.'],
      observe: ['Le motif du refus est-il compris ?'],
    },
    {
      id: 'n3-effet', title: 'L’adversaire touche le mur', stage: 'race', durationS: 90, completion: 'any',
      text: { pilot: 'Évitez le mur posé par cyan.', copilot: 'Le pilote rose approche du mur posé par votre copilote.' },
      byTeam: { B: { pilot: 'Un mur est apparu : adaptez votre trajectoire.' } },
      needs: [{ event: 'wallHit', team: 'B' }],
      aid: ['Le mur est sur le parcours rose.', 'Il se trouve devant la voiture rose.', 'Roulez jusqu’au mur.'],
      observe: ['Le pilote adverse réagit-il au mur ?'],
    },
  ],
};
