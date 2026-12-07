/**
 * N2 · Le stock secret et le bonus volé : stock privé du copilote, armement public, geste neutre volé par l'adversaire.
 * Notions : territoires privé / groupe, transition de territoire, tâche compétitive, arbitrage du serveur.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N2), server/rules/armedPickup.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N2: ScenarioDefinition = {
  id: 'N2',
  title: 'Le stock secret et le bonus volé',
  summary: 'Cyan ramasse un lance-pierre en secret, l’arme à la vue de tous ; Rose, sans stock, le lui vole en faisant le geste avant lui.',
  durationMin: 4,
  devices: ['table', 'téléphones copilotes'],
  notion: 'Territoire privé → groupe, transition de territoire, tâche compétitive',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n2-stock', title: 'Le stock reste privé', stage: 'race', durationS: 60, completion: 'both',
      text: { pilot: 'Ramassez un lance-pierre : il arrive chez votre copilote.', copilot: 'Votre pilote ramasse un bonus : il apparaît dans votre réserve.' },
      byTeam: { B: { pilot: 'Gardez votre voiture en piste.', copilot: 'Répondez à la question : que sait-on du stock cyan ?' } },
      demo: 'pickup',
      setup: { pickup: 'slingshot' },
      needs: [{ event: 'pickup', team: 'A' }, { event: 'answer', team: 'B' }],
      question: { id: 'n2-q1', text: 'Que sait-on du stock cyan ?', choices: ['Rien : il est privé', 'Son contenu', 'Son contenu et sa quantité'], expected: 0, team: 'B', device: 'phone' },
      actors: [{ who: 'pilot', action: 'collect', team: 'A', afterMs: 600 }, { who: 'copilot', action: 'answer', team: 'B', afterMs: 3500 }],
      aid: ['Cyan doit ramasser un bonus.', 'Le bonus arrive sur le téléphone du copilote cyan.', 'Passez sur un ramassable avec la voiture cyan.'],
      observe: ['Qui croit que l’adversaire voit son stock ?'],
    },
    {
      id: 'n2-arme', title: 'L’armement devient public', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Le bonus armé est visible de tous sur la table.', copilot: 'Touchez POWER : le bonus devient armé et visible de tous.' },
      demo: 'power',
      needs: [{ event: 'itemArmed', team: 'A' }],
      actors: [{ who: 'copilot', action: 'power', until: 'itemArmed', team: 'A', afterMs: 1200 }],
      aid: ['Le copilote cyan arme son bonus.', 'Le bouton ⏻ se trouve sur le poste du copilote cyan.', 'Touchez ⏻.'],
      observe: ['L’armement public est-il compris comme une prise de risque ?'],
    },
    {
      id: 'n2-vol', title: 'Le bonus est volé', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Évitez la zone d’impact.', copilot: 'Le bonus cyan est armé et visible : faites le geste avant son propriétaire.' },
      byTeam: { A: { copilot: 'Votre bonus est armé : utilisez-le avant que l’adversaire ne le prenne.' } },
      demo: 'sling',
      needs: [{ event: 'itemStolen', team: 'B' }],
      actors: [{ who: 'copilot', action: 'sling', until: 'stoneWarning', team: 'B', afterMs: 1500 }],
      aid: ['Le geste du bonus armé est ouvert à tous.', 'Le geste se fait dans la zone de la table.', 'Deux doigts fixes, tirez avec le troisième.'],
      observe: ['L’équipe rose comprend-elle le vol sans consigne ?'],
    },
    {
      id: 'n2-compris', title: 'Comprendre ce qui s’est passé', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Regardez la table : que s’est-il passé ?', copilot: 'Répondez : que s’est-il passé avec votre bonus ?' },
      needs: [{ event: 'answer', team: 'A' }],
      question: { id: 'n2-q2', text: 'Que s’est-il passé avec votre bonus ?', choices: ['Il a été volé', 'Il a expiré', 'Il est toujours là'], expected: 0, team: 'A', device: 'phone' },
      actors: [{ who: 'copilot', action: 'answer', team: 'A', afterMs: 2500 }],
      aid: ['Regardez votre réserve.', 'Votre réserve est vide.', 'Lisez le message sur votre téléphone.'],
      observe: ['Le message « bonus volé » est-il vu ?'],
    },
  ],
};
