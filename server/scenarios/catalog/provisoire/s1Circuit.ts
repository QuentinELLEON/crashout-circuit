/**
 * S1 · Dessiner le circuit : deux points de raccord, un tracé par équipe, génération puis bouton « Lancer la course ».
 * Le scénario s'arrête à ce bouton : la course elle-même est celle de S5.
 * Les joueurs dessinent eux-mêmes dans les deux modes : aucun acteur ne peut tracer à leur place, la démonstration
 * donne donc les consignes et attend les vrais gestes sur la table.
 * Liens : server/rules/session/trackCreation.ts (événements du dessin), docs/ihm-reparties/scenarios-provisoires.md.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';

export const S1: ScenarioDefinition = {
  id: 'S1',
  title: 'Dessiner le circuit',
  summary: 'Cyan et rose posent deux points de raccord, chacun trace sa moitié du circuit, puis le circuit est généré et le bouton « Lancer la course » clôt le scénario.',
  durationMin: 4,
  devices: ['table'],
  notion: 'Territoire de groupe, conscience spatiale, tâche collaborative et compétitive',
  start: 'map',
  drawCircuit: 'always',
  endsAtLaunch: true,
  steps: [
    {
      id: 's1-ancres', title: 'Placer les deux points de raccord', stage: 'map', durationS: 60, completion: 'any',
      text: {
        pilot: 'Posez un doigt chacun sur la table : ce sont les deux points où les deux moitiés du circuit se rejoignent.',
        copilot: 'Posez un doigt chacun sur la table : ce sont les deux points où les deux moitiés du circuit se rejoignent.',
        hint: 'Un point de chaque côté, assez loin l’un de l’autre.',
      },
      needs: [{ event: 'anchorPlaced', by: 'any' }],
      aid: ['Les deux équipes posent les deux points.', 'Les points se posent de chaque côté de la table.', 'Touchez la table avec un doigt par point.'],
      observe: ['Chaque joueur lit-il le texte qui lui est destiné sans tourner la tête ?', 'Les deux points sont-ils posés à deux ?'],
    },
    {
      id: 's1-traces', title: 'Dessiner chacun sa moitié', stage: 'map', durationS: 90, completion: 'both', ordered: true,
      text: {
        pilot: 'Cyan trace sa moitié du circuit d’un point à l’autre, puis rose trace la sienne.',
        copilot: 'Cyan trace sa moitié du circuit d’un point à l’autre, puis rose trace la sienne.',
        hint: 'Glissez le doigt sans le lever, de votre point de départ jusqu’à l’autre point.',
      },
      needs: [{ event: 'strokeAccepted', team: 'A' }, { event: 'strokeAccepted', team: 'B' }],
      aid: ['Chaque équipe dessine à tour de rôle.', 'Le tracé relie les deux points.', 'Glissez le doigt d’un point à l’autre.'],
      observe: ['Les refus de tracé sont-ils compris ?', 'L’ordre cyan puis rose est-il respecté sans aide ?'],
    },
    {
      id: 's1-circuit', title: 'Générer le circuit', stage: 'map', durationS: 30, completion: 'any',
      text: { pilot: 'Validez le dessin : le circuit se construit.', copilot: 'Validez le dessin : le circuit se construit.' },
      needs: [{ event: 'trackGenerated', by: 'any' }],
      aid: ['Les deux moitiés sont tracées.', 'Le bouton de validation est au centre.', 'Touchez le bouton de validation.'],
      observe: ['Un circuit roulable est-il obtenu ?', 'La construction animée est-elle regardée par tous ?'],
    },
    {
      id: 's1-lancer', title: 'Lancer la course', stage: 'ready', durationS: 60, completion: 'any',
      text: {
        pilot: 'Le circuit est prêt : touchez « Lancer la course » au centre de la table.',
        copilot: 'Le circuit est prêt : touchez « Lancer la course » au centre de la table.',
        hint: 'Le bouton est au milieu de la table, lisible des deux côtés.',
      },
      needs: [{ event: 'raceLaunched', by: 'any' }],
      aid: ['Le circuit dessiné est affiché.', 'Le bouton de départ est au centre de la table.', 'Touchez le bouton « Lancer la course ».'],
      observe: ['Le circuit dessiné est-il reconnu comme le leur ?', 'Le bouton de départ est-il trouvé sans aide ?'],
    },
  ],
};
