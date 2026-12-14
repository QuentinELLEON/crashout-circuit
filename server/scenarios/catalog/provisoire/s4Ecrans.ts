/**
 * S4 · Écrans du pilote et du copilote, un à la fois : l'écran du pilote seul (direction, pédale), puis celui du copilote seul
 * (réserve de bonus, armement). À chaque étape, l'autre rôle est prié de ne pas toucher et de regarder l'écran présenté.
 * Liens : client-phone/pilot/, client-phone/copilot/, server/scenarios/catalog/e1Evaluation.ts (mêmes événements).
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';

const LOOK_AT_PILOT = 'Ne touchez pas à votre écran : regardez celui de votre pilote.';
const LOOK_AT_COPILOT = 'Ne touchez pas à votre écran : regardez celui de votre copilote.';

export const S4: ScenarioDefinition = {
  id: 'S4',
  title: 'Écrans pilote et copilote',
  summary: 'L’écran du pilote seul (direction, pédale), puis l’écran du copilote seul (réserve de bonus, armement) : un rôle à la fois.',
  durationMin: 5,
  devices: ['téléphone pilote', 'téléphone copilote'],
  notion: 'Écrans privés et complémentaires, un seul rôle actif à la fois, lisibilité de chaque écran pris isolément',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 's4-pilote-direction', title: 'Écran du pilote : la direction', stage: 'race', durationS: 90, completion: 'both',
      text: { pilot: 'Écran du pilote : touchez la flèche gauche puis la flèche droite pour diriger la voiture.', copilot: LOOK_AT_PILOT },
      demo: 'steer',
      needs: [{ event: 'steerLeft' }, { event: 'steerRight' }],
      actors: [{ who: 'pilot', action: 'steerTest', afterMs: 900 }],
      aid: ['Seul le pilote touche son écran.', 'Les flèches sont au bord de l’écran du pilote.', 'Touchez la flèche gauche puis la flèche droite.'],
      observe: ['Le pilote trouve-t-il les flèches seul ?', 'Les vues (périphérique, cockpit, poursuite) sont-elles découvertes ?', 'Le copilote regarde-t-il bien l’écran de son pilote ?'],
    },
    {
      id: 's4-pilote-pedale', title: 'Écran du pilote : la pédale', stage: 'race', durationS: 90, completion: 'both', ordered: true,
      text: { pilot: 'Écran du pilote : passez en conduite manuelle, puis maintenez la pédale pour accélérer.', copilot: LOOK_AT_PILOT },
      demo: 'pedal',
      needs: [{ event: 'driveMode', value: 'pedal' }, { event: 'pedalUsed' }],
      actors: [{ who: 'pilot', action: 'toggleDrive', afterMs: 1500 }, { who: 'pilot', action: 'pedal', afterMs: 3000 }],
      aid: ['Le mode se change depuis l’écran du pilote.', 'Le libellé du mode est près des flèches.', 'Touchez le libellé : une pédale apparaît, maintenez-la.'],
      observe: ['Le changement de mode est-il découvert sans aide ?', 'La pédale et les flèches se tiennent-elles ensemble ?'],
    },
    {
      id: 's4-copilote-reserve', title: 'Écran du copilote : la réserve', stage: 'race', durationS: 90, completion: 'any',
      text: {
        pilot: 'Ramassez un bonus : il arrive dans la réserve de votre copilote.',
        copilot: 'Écran du copilote : regardez votre réserve, le bonus ramassé par votre pilote y apparaît.',
      },
      byTeam: { B: { pilot: 'Gardez votre voiture en piste.', copilot: 'Cyan découvre son écran de copilote : regardez-le.' } },
      demo: 'pickup',
      setup: { pickup: 'boost' },
      needs: [{ event: 'pickup', team: 'A' }],
      actors: [{ who: 'pilot', action: 'collect', team: 'A', afterMs: 600 }],
      aid: ['Le bonus passe du pilote au copilote.', 'La réserve est sur l’écran du copilote.', 'Passez sur un ramassable avec la voiture cyan.'],
      observe: ['Le copilote remarque-t-il l’arrivée du bonus sans qu’on le lui dise ?', 'Le bonus reste-t-il invisible pour l’adversaire ?'],
    },
    {
      id: 's4-copilote-arme', title: 'Écran du copilote : armer le bonus', stage: 'race', durationS: 90, completion: 'any',
      text: {
        pilot: LOOK_AT_COPILOT,
        copilot: 'Écran du copilote : touchez POWER pour armer le bonus de la réserve.',
      },
      byTeam: { B: { pilot: 'Gardez votre voiture en piste.', copilot: 'Cyan arme son bonus : regardez la table, l’armement y est visible.' } },
      demo: 'power',
      setup: { stock: { item: 'boost' } },
      needs: [{ event: 'itemArmed', team: 'A' }],
      actors: [{ who: 'copilot', action: 'power', until: 'itemArmed', team: 'A', afterMs: 1200 }],
      aid: ['Le copilote prépare le bonus.', 'Le bouton ⏻ se trouve sur l’écran du copilote.', 'Touchez ⏻ : le bonus est armé.'],
      observe: ['Le bouton POWER est-il trouvé sans aide ?', 'L’armement est-il perçu sur la table par l’autre équipe ?'],
    },
  ],
};
