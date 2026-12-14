/**
 * N4 · Deux pannes en même temps : réparation à deux sur deux appareils, une seule alerte prioritaire par téléphone.
 * Notions : surcharge informationnelle, collaboration synchrone, alerte prioritaire unique.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N4), client-shared/priorityAlert.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N4: ScenarioDefinition = {
  id: 'N4',
  title: 'Deux pannes en même temps',
  summary: 'Les deux voitures tombent en panne à quelques secondes d’écart ; chaque équipe répare à deux pendant qu’un bonus est armé.',
  durationMin: 3,
  devices: ['table', 'téléphones pilote et copilote'],
  notion: 'Surcharge informationnelle, alerte prioritaire unique, collaboration synchrone',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n4-pannes', title: 'Les deux voitures tombent en panne', stage: 'race', durationS: 30, completion: 'both',
      text: { pilot: 'Votre voiture est en panne.', copilot: 'La voiture de {team} est en panne : réparez avec votre pilote.' },
      setup: { breakdown: { gapMs: 2500 }, keepBroken: true },
      needs: [{ event: 'carDisabled' }],
      aid: ['Les deux voitures sont arrêtées.', 'La jauge de réparation est sur la table.', 'Regardez la table.'],
      observe: ['Les joueurs voient-ils les deux pannes ?'],
    },
    {
      id: 'n4-reparation', title: 'Réparer à deux malgré les alertes', stage: 'race', durationS: 120, completion: 'both',
      text: { pilot: 'Maintenez votre clé de réparation avec votre copilote.', copilot: 'Maintenez votre clé de réparation avec votre pilote.', hint: 'Relâcher l’un remet la jauge à zéro.' },
      demo: 'repair',
      setup: { stock: { item: 'slingshot', armed: true } },
      needs: [{ event: 'repairDone' }],
      actors: [{ who: 'copilot', action: 'repair', until: 'repairDone', afterMs: 1500 }],
      aid: ['Il faut réparer ensemble.', 'Chaque poste a sa clé de réparation.', 'Maintenez les deux clés jusqu’au remplissage.'],
      observe: ['Combien d’alertes sont manquées ?', 'L’équipe comprend-elle qu’il faut tenir ensemble ?'],
    },
  ],
};
