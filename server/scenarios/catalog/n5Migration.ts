/**
 * N5 · Changer d'appareil en pleine course : le poste du pilote migre de la table vers un téléphone sans perdre la voiture, puis change de mode de conduite et revient.
 * Le mode de direction (joystick, gyroscope) reste local au téléphone ; la réversibilité est donc mesurée sur le mode de conduite (auto / pédale), connu du serveur.
 * Notions : répartition par migration, continuité sémantique et d'état, réversibilité.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N5), server/tableStations.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N5: ScenarioDefinition = {
  id: 'N5',
  title: 'Changer d’appareil en pleine course',
  summary: 'Le pilote cyan conduit sur la table, migre vers son téléphone sans arrêter la voiture, change de mode puis revient au précédent.',
  durationMin: 4,
  devices: ['table', 'téléphone pilote cyan'],
  notion: 'Répartition par migration, continuité d’état et sémantique, réversibilité',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n5-table', title: 'Conduire depuis la table', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Conduisez avec les flèches de votre poste sur la table.', copilot: 'Suivez la voiture de votre pilote.' },
      demo: 'steer',
      needs: [{ event: 'steerLeft', team: 'A' }, { event: 'steerRight', team: 'A' }],
      actors: [{ who: 'pilot', action: 'steerTest', team: 'A', afterMs: 900 }],
      aid: ['Dirigez la voiture cyan.', 'Les flèches sont au bord de la table.', 'Touchez la flèche gauche puis droite.'],
      observe: ['Aisance de la conduite sur la table'],
    },
    {
      id: 'n5-migration', title: 'Migrer le poste vers le téléphone', stage: 'race', durationS: 90, completion: 'any',
      text: { pilot: 'Scannez le QR de votre poste avec votre téléphone sans arrêter la course.', copilot: 'Le pilote cyan change d’appareil : sa voiture ne s’arrête pas.' },
      needs: [{ event: 'seatTakenOver', team: 'A' }],
      actors: [{ who: 'system', action: 'emit', value: 'seatTakenOver', team: 'A', afterMs: 4000 }],
      aid: ['Le poste peut se reprendre au téléphone.', 'Le QR du poste est affiché sur la table.', 'Scannez le QR du poste du pilote cyan.'],
      observe: ['Hésitation, regard perdu, voiture qui dérive pendant la migration'],
    },
    {
      id: 'n5-modes', title: 'Changer de mode puis revenir', stage: 'race', durationS: 90, completion: 'any',
      text: { pilot: 'Passez en mode pédale puis revenez à l’avance automatique.', copilot: 'Le pilote cyan change de mode de conduite, puis revient.' },
      needs: [{ event: 'driveMode', team: 'A', count: 2 }],
      actors: [{ who: 'pilot', action: 'toggleDrive', team: 'A', afterMs: 1500 }, { who: 'pilot', action: 'toggleDrive', team: 'A', afterMs: 5000 }],
      aid: ['Le mode de conduite se change au poste.', 'Le libellé du mode est près des commandes.', 'Touchez le libellé, puis touchez-le encore pour revenir.'],
      observe: ['Le retour au mode précédent est-il trouvé ?'],
    },
  ],
};
