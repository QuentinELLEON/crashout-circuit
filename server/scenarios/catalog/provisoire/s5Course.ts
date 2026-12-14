/**
 * S5 · Course normale : choisir ses appareils, partir sur le circuit prédéfini et courir jusqu'à l'arrivée, sans consigne en cours de route.
 * Contrairement aux autres scénarios, la course se termine vraiment (`endsRace`) : l'étape finale attend l'événement `raceFinished`.
 * Liens : server/rules/session/raceResult.ts (fin de course), server/scenarios/scenarioTypes.ts (endsRace).
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';

export const S5: ScenarioDefinition = {
  id: 'S5',
  title: 'Course normale',
  summary: 'Les équipes choisissent leurs appareils, la course part sur le circuit prédéfini et se joue jusqu’à l’arrivée, avec tous les bonus.',
  durationMin: 8,
  devices: ['table', 'téléphones', 'manette Wii (facultative)'],
  notion: 'Partie complète sans consigne : conduite, bonus, réparation, rivalité entre les deux équipes',
  start: 'setup',
  drawCircuit: 'never',
  endsRace: true,
  steps: [
    {
      id: 's5-appareils', title: 'Choisir l’appareil de chaque poste', stage: 'setup', durationS: 90, completion: 'both',
      text: {
        pilot: 'Choisissez l’appareil de votre poste : table, téléphone ou manette Wii.',
        copilot: 'Choisissez l’appareil de votre poste : table ou téléphone.',
        hint: 'Les deux joueurs de {team} décident ensemble.',
      },
      demo: 'identify',
      needs: [{ event: 'deviceChosen', count: 2 }],
      actors: [{ who: 'system', action: 'chooseDevices', afterMs: 800 }],
      aid: ['Dites à chaque équipe de régler ses deux postes.', 'Montrez la ligne des appareils sous chaque poste.', 'Touchez le pictogramme de l’appareil voulu.'],
      observe: ['Le joueur retrouve-t-il sa place sans aide ?'],
    },
    {
      id: 's5-depart', title: 'Lancer la course', stage: 'setup', durationS: 60, completion: 'any',
      text: { pilot: 'Quand les postes sont prêts, lancez la course.', copilot: 'Quand les postes sont prêts, lancez la course.' },
      needs: [{ event: 'setupConfirmed', by: 'any' }],
      actors: [{ who: 'system', action: 'confirmSetup', afterMs: 1500 }],
      aid: ['Vérifiez que chaque poste est prêt.', 'Le bouton de départ est au centre de l’écran de préparation.', 'Touchez le bouton de départ.'],
      observe: ['Les postes pris sur téléphone ont-ils bien disparu de la table ?'],
    },
    {
      id: 's5-course', title: 'Courir jusqu’à l’arrivée', stage: 'race', durationS: 600, completion: 'any',
      text: {
        pilot: 'Course normale : pilotez comme vous voulez, la première voiture qui finit ses tours gagne.',
        copilot: 'Aidez votre pilote et gênez l’autre équipe : zone de boost, lance-pierre, encre, réparation.',
      },
      needs: [{ event: 'raceFinished', by: 'any' }],
      aid: ['La course suit les règles habituelles.', 'La première voiture qui termine ses tours gagne.', 'Roulez jusqu’à la ligne d’arrivée.'],
      observe: ['Stratégies de pilotage et de bonus', 'Équilibre entre les rôles', 'Fonctionnalités ignorées', 'Lecture du résultat final'],
    },
  ],
};
