/**
 * S2 · Prendre en main la conduite : choisir téléphone ou manette Wii, relier la manette, diriger, passer à la pédale, rouler librement.
 * Manette Wii : l'inclinaison tourne, B accélère, 1 change de mode (client-wiimote/control/). Le téléphone envoie les mêmes ordres.
 * Liens : server/rules/session/seatSetup.ts (événements wiimoteLinked et deviceChosen), docs/pilote-wiimote-decision.md.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';

export const S2: ScenarioDefinition = {
  id: 'S2',
  title: 'Conduite : téléphone et manette Wii',
  summary: 'Chaque pilote choisit son appareil, relie la manette Wii s’il la préfère, dirige, passe à la pédale puis roule librement.',
  durationMin: 5,
  devices: ['table', 'téléphone pilote', 'manette Wii'],
  notion: 'Association d’un appareil de pilotage, deux commandes pour les mêmes ordres, réversibilité du mode de conduite',
  start: 'setup',
  drawCircuit: 'never',
  steps: [
    {
      id: 's2-appareils', title: 'Choisir son appareil de pilotage', stage: 'setup', durationS: 90, completion: 'both',
      text: {
        pilot: 'Choisissez votre appareil de pilotage : téléphone ou manette Wii.',
        copilot: 'Choisissez votre appareil : table ou téléphone.',
        hint: 'Les deux joueurs de {team} décident ensemble.',
      },
      demo: 'identify',
      needs: [{ event: 'deviceChosen', count: 2 }],
      actors: [{ who: 'system', action: 'chooseDevices', afterMs: 800 }],
      aid: ['Dites à chaque équipe de régler ses deux postes.', 'Montrez la ligne des appareils sous chaque poste.', 'Touchez le pictogramme de l’appareil voulu.'],
      observe: ['Le pilote trouve-t-il le choix « manette Wii » sans aide ?', 'Comprend-il que son poste quitte la table s’il joue sur téléphone ?'],
    },
    {
      id: 's2-wii', title: 'Relier la manette Wii', stage: 'setup', durationS: 60, completion: 'any',
      text: {
        pilot: 'Pilote à la manette Wii : appuyez sur CONNECTER LA MANETTE, puis tenez la manette droite pendant le calibrage.',
        copilot: 'Votre pilote relie sa manette : attendez qu’elle soit prête (« Direction prête »).',
        hint: 'Pas de manette Wii : passez cette étape.',
      },
      needs: [{ event: 'wiimoteLinked', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'wiimoteLinked', team: 'A', afterMs: 1500 }],
      aid: ['Une manette Wii doit être appairée à l’ordinateur de la table.', 'Le bouton se trouve sur la fiche du pilote réglé sur manette.', 'Touchez CONNECTER LA MANETTE puis choisissez la manette.'],
      observe: ['Le pilote comprend-il qu’il doit tenir la manette droite pendant le calibrage ?', 'La LED allumée sur la manette est-elle remarquée ?'],
    },
    {
      id: 's2-depart', title: 'Lancer la course', stage: 'setup', durationS: 60, completion: 'any',
      text: { pilot: 'Quand les postes sont prêts, lancez la course.', copilot: 'Quand les postes sont prêts, lancez la course.' },
      needs: [{ event: 'setupConfirmed', by: 'any' }],
      actors: [{ who: 'system', action: 'confirmSetup', afterMs: 1500 }],
      aid: ['Vérifiez que chaque poste est prêt.', 'Le bouton de départ est au centre de l’écran de préparation.', 'Touchez le bouton de départ.'],
      observe: ['Les postes pris sur téléphone ont-ils bien disparu de la table ?'],
    },
    {
      id: 's2-direction', title: 'Diriger la voiture', stage: 'race', durationS: 90, completion: 'both',
      text: {
        pilot: 'Tournez à gauche puis à droite : sur téléphone, touchez les flèches ; à la manette Wii, inclinez-la d’un côté puis de l’autre.',
        copilot: 'Suivez la voiture de votre pilote : elle avance seule, il ne fait que diriger.',
        hint: 'Le bouton HOME de la manette refait le calibrage.',
      },
      demo: 'steer',
      needs: [{ event: 'steerLeft' }, { event: 'steerRight' }],
      actors: [{ who: 'pilot', action: 'steerTest', afterMs: 900 }],
      aid: ['Les pilotes dirigent, la voiture avance seule.', 'Les flèches sont au bord de votre poste ; la manette se penche comme un volant.', 'Touchez la flèche gauche puis la flèche droite, ou penchez la manette.'],
      observe: ['Réactivité perçue, téléphone et manette', 'Le sens de rotation de la manette est-il compris ?', 'Texte « PILOTAGE AUTO »'],
    },
    {
      id: 's2-pedale', title: 'Passer à la pédale', stage: 'race', durationS: 120, completion: 'both', ordered: true,
      text: {
        pilot: 'Passez en conduite manuelle puis accélérez : sur téléphone, touchez le mode puis maintenez la pédale ; à la manette Wii, appuyez sur 1 puis maintenez B.',
        copilot: 'Votre pilote passe en conduite manuelle.',
      },
      demo: 'pedal',
      needs: [{ event: 'driveMode', value: 'pedal' }, { event: 'pedalUsed' }],
      actors: [{ who: 'pilot', action: 'toggleDrive', afterMs: 1500 }, { who: 'pilot', action: 'pedal', afterMs: 3000 }],
      aid: ['Le mode de pilotage se change depuis votre poste.', 'Le libellé du mode est près des flèches ; sur la manette c’est le bouton 1.', 'Touchez le libellé : une pédale apparaît, maintenez-la (B sur la manette).'],
      observe: ['Découverte du changement de mode', 'Utilisation simultanée de la pédale et de la direction', 'Confort et charge du pilote'],
    },
    {
      id: 's2-libre', title: 'Rouler librement', stage: 'race', durationS: 90, completion: 'both',
      text: {
        pilot: 'Choisissez l’appareil et le mode de conduite que vous préférez, puis franchissez trois portiques.',
        copilot: 'Encouragez votre pilote : trois portiques à franchir.',
      },
      needs: [{ event: 'checkpoint', count: 3 }],
      aid: ['Faites avancer votre voiture sur le circuit.', 'Suivez la piste jusqu’aux portiques.', 'Franchissez trois portiques de la piste.'],
      observe: ['Mode et appareil gardés', 'Communication entre les partenaires'],
    },
  ],
};
