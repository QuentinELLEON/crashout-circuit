/**
 * S3 · Bonus : poulpe. Un seul joueur, sur le téléphone du pilote cyan, subit l'encre de l'adversaire : rose, entièrement
 * simulée, ramasse le bonus puis le lui lance. Démonstration seulement : sans acteurs, personne ne jouerait rose.
 * Les étapes sont propres à ce scénario (consignes adressées à un joueur seul) ; les règles de l'encre sont celles de N10.
 * Liens : server/scenarios/catalog/n10Encre.ts, server/rules/gameplay/ink/inkItem.ts, client-shared/inkOverlay.ts.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';

export const S3: ScenarioDefinition = {
  id: 'S3',
  title: 'Bonus : poulpe',
  summary: 'Un seul joueur, sur son téléphone de pilote cyan : rose, simulée, ramasse un poulpe (l’encre) et le lui lance. Il garde sa voiture en piste malgré la tache.',
  durationMin: 3,
  devices: ['table', 'téléphone pilote cyan'],
  notion: 'Perturbation ciblée entre équipes, retour d’état sur l’écran privé du pilote, joueur seul face à un adversaire simulé',
  start: 'race',
  drawCircuit: 'never',
  demoOnly: true,
  steps: [
    {
      id: 's3-ramasse', title: 'L’adversaire ramasse un poulpe', stage: 'race', durationS: 60, completion: 'any', focusTeam: 'A',
      text: {
        pilot: 'Roulez : l’équipe rose ramasse un poulpe, un bonus d’encre qui vise votre écran.',
        copilot: 'Votre pilote roule : l’équipe rose ramasse un poulpe, un bonus d’encre qui vise son écran.',
        hint: 'Gardez la voiture sur la piste, la tache arrive.',
      },
      demo: 'pickup',
      setup: { pickup: 'ink' },
      needs: [{ event: 'pickup', team: 'B' }],
      actors: [{ who: 'pilot', action: 'collect', team: 'B', afterMs: 600 }],
      aid: ['Rose doit ramasser un bonus.', 'Le bonus arrive sur le téléphone du copilote rose.', 'Passez sur un ramassable avec la voiture rose.'],
      observe: ['Le joueur comprend-il que ce bonus vise son écran et non celui de l’adversaire ?'],
    },
    {
      id: 's3-poulpe', title: 'Le poulpe vous éclabousse', stage: 'race', durationS: 60, completion: 'any',
      text: {
        pilot: 'Une tache d’encre va couvrir votre écran : gardez le cap, elle s’efface au bout de quelques secondes.',
        copilot: 'L’encre rose part sur l’écran de votre pilote : il garde le cap malgré la tache.',
        hint: 'Aucun geste à faire : regardez la tache arriver sur votre téléphone.',
      },
      setup: { stock: { item: 'ink' } },
      needs: [{ event: 'inkSplat', team: 'A' }],
      actors: [{ who: 'copilot', action: 'power', team: 'B', afterMs: 1500 }],
      aid: ['Le copilote rose touche POWER.', 'Le bouton ⏻ se trouve sur le poste du copilote rose.', 'Touchez ⏻ : aucun geste n’est demandé.'],
      observe: ['Le joueur comprend-il d’où vient la tache ?', 'Garde-t-il sa voiture en piste malgré la vue réduite ?'],
    },
    {
      id: 's3-compris', title: 'Comprendre ce qui s’est passé', stage: 'race', durationS: 60, completion: 'any', focusTeam: 'A',
      text: { pilot: 'Répondez sur votre téléphone : que s’est-il passé ?', copilot: 'Votre pilote répond sur son téléphone : que s’est-il passé ?' },
      needs: [{ event: 'answer', team: 'A' }],
      question: { id: 's3-q1', text: 'Qu’avez-vous vu sur votre écran ?', choices: ['Une tache qui cache la route', 'Rien de particulier', 'Un message d’erreur'], expected: 0, team: 'A', device: 'phone' },
      actors: [{ who: 'pilot', action: 'answer', team: 'A', afterMs: 9000 }],
      aid: ['Regardez la tache sur le téléphone.', 'La tache couvre l’écran du pilote cyan.', 'Touchez la réponse sur le téléphone.'],
      observe: ['Le joueur lit-il la question malgré la tache qui s’efface ?', 'La baisse de maniabilité est-elle perçue ?'],
    },
  ],
};
