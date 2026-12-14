/**
 * N10 · Sous l'encre : rose ramasse une encre et la lance, le pilote cyan sur téléphone reçoit la tache sur son écran.
 * Notions : perturbation ciblée entre équipes, retour d'état sur l'écran privé du pilote, tâche compétitive.
 * Liens : server/rules/gameplay/ink/inkItem.ts, client-shared/inkOverlay.ts, docs/ihm-reparties/scenarios-implementation.md (N10).
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N10: ScenarioDefinition = {
  id: 'N10',
  title: 'Sous l’encre',
  summary: 'Rose ramasse une encre et la lance ; le pilote cyan, sur téléphone, voit son écran recouvert d’une tache et sa voiture répondre moins bien.',
  durationMin: 3,
  devices: ['table', 'téléphone pilote cyan'],
  notion: 'Perturbation ciblée entre équipes, retour d’état sur l’écran privé du pilote, tâche compétitive',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n10-ramasse', title: 'Rose ramasse une encre', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Ramassez une encre : elle arrive chez votre copilote.', copilot: 'Votre pilote ramasse une encre : elle apparaît dans votre réserve.' },
      byTeam: { A: { pilot: 'Gardez votre voiture en piste.', copilot: 'Rose ramasse une encre : elle vise votre pilote.' } },
      demo: 'pickup',
      setup: { pickup: 'ink' },
      needs: [{ event: 'pickup', team: 'B' }],
      actors: [{ who: 'pilot', action: 'collect', team: 'B', afterMs: 600 }],
      aid: ['Rose doit ramasser un bonus.', 'Le bonus arrive sur le téléphone du copilote rose.', 'Passez sur un ramassable avec la voiture rose.'],
      observe: ['Rose comprend-elle que ce bonus vise l’adversaire et non sa propre voiture ?'],
    },
    {
      id: 'n10-lance', title: 'Rose lance l’encre sur cyan', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Gardez le cap : l’adversaire peut vous éclabousser.', copilot: 'Touchez POWER : l’encre part sur le pilote adverse.' },
      byTeam: { A: { copilot: 'Rose prépare un bonus : surveillez l’écran de votre pilote.' } },
      demo: 'power',
      setup: { stock: { item: 'ink' } },
      needs: [{ event: 'inkSplat', team: 'A' }],
      actors: [{ who: 'copilot', action: 'power', team: 'B', afterMs: 1500 }],
      aid: ['Le copilote rose touche POWER.', 'Le bouton ⏻ se trouve sur le poste du copilote rose.', 'Touchez ⏻ : aucun geste n’est demandé.'],
      observe: ['Le pilote cyan comprend-il d’où vient la tache ?', 'Le pilote cyan garde-t-il sa voiture en piste malgré la vue réduite ?'],
    },
    {
      id: 'n10-compris', title: 'Comprendre ce qui s’est passé', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Regardez votre écran : que s’est-il passé ?', copilot: 'Répondez : que voit votre pilote ?' },
      byTeam: { B: { pilot: 'Gardez votre voiture en piste.', copilot: 'Votre encre est partie : observez le pilote cyan.' } },
      needs: [{ event: 'answer', team: 'A' }],
      question: { id: 'n10-q1', text: 'Qu’avez-vous vu sur votre écran ?', choices: ['Une tache qui cache la route', 'Rien de particulier', 'Un message d’erreur'], expected: 0, team: 'A', device: 'phone' },
      actors: [{ who: 'copilot', action: 'answer', team: 'A', afterMs: 2500 }],
      aid: ['Regardez l’écran du pilote cyan.', 'La tache couvre le téléphone du pilote cyan.', 'Touchez la réponse sur le téléphone.'],
      observe: ['Le pilote lit-il la question malgré la tache ?', 'La baisse de maniabilité est-elle perçue ?'],
    },
  ],
};
