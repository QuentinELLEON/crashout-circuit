/**
 * N6 · Le téléphone qui s'éteint : coupure, reprise de la même place, puis reprise par un autre téléphone.
 * Notions : continuité d'état, résilience, retours d'état (déconnecté, reconnexion), association dynamique.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N6), server/rules/session/playerSeats.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N6: ScenarioDefinition = {
  id: 'N6',
  title: 'Le téléphone qui s’éteint',
  summary: 'Le téléphone du pilote rose perd le réseau : sa voiture passe en automatique, puis il reprend la même place, ou un autre téléphone la reprend.',
  durationMin: 3,
  devices: ['table', 'téléphone pilote rose', 'second téléphone'],
  notion: 'Continuité d’état, retours d’état, association dynamique des appareils',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n6-coupure', title: 'Le téléphone perd le réseau', stage: 'race', durationS: 60, completion: 'both',
      text: { pilot: 'Le réseau du pilote rose est coupé : la voiture passe en automatique.', copilot: 'Le pilote rose est déconnecté : la table l’indique.' },
      byTeam: { A: { pilot: 'Continuez à conduire : la voiture rose passe en automatique.' } },
      needs: [{ event: 'seatDisconnected', team: 'B' }],
      actors: [{ who: 'system', action: 'disconnectSeat', team: 'B', afterMs: 3000 }],
      aid: ['Le pilote rose perd son réseau.', 'Désactivez le Wi-Fi du téléphone du pilote rose.', 'Passez le téléphone rose en mode avion.'],
      observe: ['Le joueur sait-il ce qui se passe ?', 'Le message « reconnexion » est-il vu ?'],
    },
    {
      id: 'n6-reprise', title: 'Même téléphone, même place', stage: 'race', durationS: 60, completion: 'both',
      text: { pilot: 'Le réseau revient : reprenez votre place sans nouveau circuit.', copilot: 'Le pilote rose revient à sa place.' },
      needs: [{ event: 'seatResumed', team: 'B' }],
      actors: [{ who: 'system', action: 'resumeSeat', team: 'B', afterMs: 6000 }],
      aid: ['Le réseau doit revenir.', 'Réactivez le Wi-Fi du téléphone rose.', 'Rouvrez la page de jeu si besoin.'],
      observe: ['Le joueur perd-il son stock ou sa place ?'],
    },
    {
      id: 'n6-autre', title: 'Un autre téléphone prend la place', stage: 'race', durationS: 90, completion: 'both',
      text: { pilot: 'Batterie vide : ouvrez /play sur un autre téléphone et reprenez la même place.', copilot: 'Un autre téléphone reprend la place du pilote rose.' },
      needs: [{ event: 'seatTakenOver', team: 'B' }],
      actors: [
        { who: 'system', action: 'disconnectSeat', team: 'B', afterMs: 800 },
        { who: 'system', action: 'emit', value: 'seatTakenOver', team: 'B', afterMs: 5000 },
        { who: 'system', action: 'resumeSeat', team: 'B', afterMs: 5300 },
      ],
      aid: ['L’animateur libère la place depuis /admin.', 'Ouvrez /play avec le code de la séance.', 'Choisissez la place du pilote rose sur le second téléphone.'],
      observe: ['La voiture a-t-elle gardé sa vie et son tour ?'],
    },
  ],
};
