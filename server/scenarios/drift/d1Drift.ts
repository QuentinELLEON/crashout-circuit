/** Exercice de prise de la voiture sur la table et de relance au volant du téléphone. */
import { DRIFT_CAR_STEP, DRIFT_SCENARIO } from '../../protocol/pilotDrift.js';
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const D1: ScenarioDefinition = {
  id: DRIFT_SCENARIO,
  title: 'Drift sur table et téléphone',
  summary: 'Prendre la voiture Cyan à la table et charger une relance avec le volant du téléphone.',
  durationMin: 2,
  devices: ['table tactile', 'téléphone pilote Cyan'],
  notion: 'Un seul pilote combine un point d’appui sur table et une direction sur téléphone.',
  start: 'setup',
  drawCircuit: 'never',
  demoOnly: true,
  steps: [
    {
      id: 'd1-poste', title: 'Relier le téléphone', stage: 'setup', focusTeam: 'A', durationS: 90, completion: 'any',
      text: {
        pilot: 'Scanne le QR code Pilote Cyan sur la table, puis lance l’essai sur la table.',
        copilot: 'Laisse le poste Pilote Cyan au téléphone et prépare la table.',
      },
      needs: [{ event: 'setupConfirmed', by: 'any', team: 'A' }],
      aid: ['Ouvre le lien de la table sur le même Wi-Fi.', 'Scanne le QR code du poste Pilote Cyan.', 'Lance l’essai une fois le téléphone connecté.'],
      observe: ['Le poste réservé se connecte au salon avant le départ.'],
    },
    {
      id: DRIFT_CAR_STEP, title: 'Déclencher une relance', stage: 'race', focusTeam: 'A', durationS: 90, completion: 'any', ordered: true,
      text: {
        pilot: 'Glisse sur le côté depuis la voiture Cyan. Garde le doigt sur la table et tourne au téléphone dans le même sens.',
        copilot: 'Observe le cercle Cyan qui suit la voiture et la relance à la sortie du drift.',
      },
      needs: [{ event: 'driftAim', team: 'A' }, { event: 'driftBoost', team: 'A' }],
      aid: ['Attends le cercle Cyan autour de la voiture.', 'Pars du cercle et glisse sur un côté sans lever le doigt.',
        'Tourne au téléphone selon la flèche jusqu’à la relance.'],
      observe: ['La prise apparaît sur le téléphone.', 'Le volant charge la jauge tant que le doigt reste posé.', 'La relance valide l’essai.'],
    },
  ],
};
