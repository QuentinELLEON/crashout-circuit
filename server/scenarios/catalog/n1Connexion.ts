/**
 * N1 · Composer ses appareils : choix de l'appareil par poste, refus d'une place prise, passage à la course, coupure d'un téléphone.
 * Notions : association dynamique des appareils, complémentarité, pattern de connexion, retours d'état.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N1).
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N1: ScenarioDefinition = {
  id: 'N1',
  title: 'Composer ses appareils',
  summary: 'Chaque équipe choisit comment elle joue ; une place prise est refusée ; un téléphone qui se coupe est repris.',
  durationMin: 4,
  devices: ['table', 'téléphones', 'manette Wii (facultative)'],
  notion: 'Association dynamique des appareils, complémentarité, pattern de connexion, retours d’état',
  start: 'setup',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n1-appareils', title: 'Choisir l’appareil de chaque poste', stage: 'setup', durationS: 90, completion: 'both',
      text: { pilot: 'Choisissez l’appareil de votre poste : table, téléphone ou manette.', copilot: 'Choisissez l’appareil de votre poste : table ou téléphone.', hint: 'Les deux joueurs de {team} décident ensemble.' },
      demo: 'identify',
      needs: [{ event: 'deviceChosen', count: 2 }],
      actors: [{ who: 'system', action: 'chooseDevices', afterMs: 800 }],
      aid: ['Dites à chaque équipe de régler ses deux postes.', 'Montrez la ligne des appareils sous chaque poste.', 'Touchez le pictogramme de l’appareil voulu.'],
      observe: ['Le joueur retrouve-t-il sa place sans aide ?', 'Comprend-il que son poste quitte la table s’il joue sur téléphone ?'],
    },
    {
      id: 'n1-refus', title: 'Une place déjà prise est refusée', stage: 'setup', durationS: 60, completion: 'any',
      text: { pilot: 'Un joueur scanne le QR d’une place déjà prise : le refus s’affiche sur son téléphone.', copilot: 'Un joueur scanne le QR d’une place déjà prise : le refus s’affiche sur son téléphone.' },
      needs: [{ event: 'seatRefused', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'seatRefused', team: 'A', afterMs: 1500 }],
      aid: ['Demandez à un joueur de scanner un QR déjà utilisé.', 'Le QR du poste figure sur l’écran de préparation.', 'Scannez avec un second téléphone le QR d’un poste déjà connecté.'],
      observe: ['Le refus est-il compris sans explication orale ?'],
    },
    {
      id: 'n1-depart', title: 'Lancer la course', stage: 'setup', durationS: 60, completion: 'any',
      text: { pilot: 'Quand les quatre postes sont prêts, lancez la course.', copilot: 'Quand les quatre postes sont prêts, lancez la course.' },
      needs: [{ event: 'setupConfirmed', by: 'any' }],
      actors: [{ who: 'system', action: 'confirmSetup', afterMs: 1500 }],
      aid: ['Vérifiez que chaque poste est prêt.', 'Le bouton de départ est au centre de l’écran de préparation.', 'Touchez le bouton de départ.'],
      observe: ['Les postes pris sur téléphone ont-ils bien disparu de la table ?'],
    },
    {
      id: 'n1-coupure', title: 'Un téléphone se coupe puis revient', stage: 'race', durationS: 60, completion: 'any', ordered: true,
      text: { pilot: 'Le téléphone du pilote rose se coupe : sa voiture passe en automatique, puis reprend la main.', copilot: 'Le téléphone du pilote rose se coupe : la table l’indique et attend son retour.' },
      needs: [{ event: 'seatDisconnected', by: 'any' }, { event: 'seatResumed', by: 'any' }],
      actors: [
        { who: 'system', action: 'disconnectSeat', team: 'B', afterMs: 3000 },
        { who: 'system', action: 'resumeSeat', team: 'B', afterMs: 9000 },
      ],
      aid: ['Coupez le Wi-Fi du téléphone rose.', 'C’est le téléphone du pilote rose.', 'Désactivez puis réactivez le Wi-Fi du téléphone.'],
      observe: ['Le joueur sait-il toujours ce qui se passe ?', 'Perd-il sa place ?'],
    },
  ],
};
