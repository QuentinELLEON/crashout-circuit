/**
 * N8 · Le public et l'animateur : un spectateur rejoint et réagit, l'animateur met en pause depuis /admin puis télécharge le journal.
 * Notions : supervision sur grand écran secondaire, duplication partielle, tâche d'animation, journal.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N8), client-spectator/, server/net/local/adminHttp.ts.
 */
import type { ScenarioDefinition } from '../scenarioTypes.js';

export const N8: ScenarioDefinition = {
  id: 'N8',
  title: 'Le public et l’animateur',
  summary: 'Un spectateur rejoint par QR et envoie une émoticône ; l’animateur met en pause, relance, puis télécharge le journal horodaté.',
  durationMin: 4,
  devices: ['table', 'spectateur', '/admin sur la machine hôte'],
  notion: 'Supervision, duplication partielle, tâche d’animation, journal',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    {
      id: 'n8-spectateur', title: 'Un spectateur rejoint', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Un spectateur rejoint la course : continuez à jouer.', copilot: 'Un spectateur rejoint la course : continuez à jouer.' },
      needs: [{ event: 'spectatorJoined', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'spectatorJoined', afterMs: 2000 }],
      aid: ['Le public peut suivre la course.', 'Le lien spectateur est dans /admin.', 'Ouvrez le lien spectateur sur un téléphone.'],
      observe: ['Le spectateur voit-il autre chose que les joueurs ?'],
    },
    {
      id: 'n8-emoticone', title: 'Le spectateur réagit', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'Une émoticône du public apparaît.', copilot: 'Une émoticône du public apparaît.' },
      needs: [{ event: 'emote', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'emote', afterMs: 2000 }],
      aid: ['Le spectateur peut réagir.', 'Les émoticônes sont sous la vue du spectateur.', 'Touchez une émoticône.'],
      observe: ['Les joueurs remarquent-ils l’émoticône ?'],
    },
    {
      id: 'n8-pause', title: 'L’animateur met en pause puis relance', stage: 'race', durationS: 90, completion: 'any', ordered: true,
      text: { pilot: 'L’animateur met la course en pause puis la relance.', copilot: 'L’animateur met la course en pause puis la relance.' },
      needs: [{ event: 'paused', by: 'any' }, { event: 'resumed', by: 'any' }],
      actors: [{ who: 'system', action: 'pause', afterMs: 1500 }],
      aid: ['L’animateur contrôle la partie depuis /admin.', 'Le bouton Pause est dans la section Partie.', 'Touchez Pause puis Reprendre.'],
      observe: ['L’animateur reste-t-il hors du champ d’attention des joueurs ?'],
    },
    {
      id: 'n8-journal', title: 'Télécharger le journal', stage: 'race', durationS: 60, completion: 'any',
      text: { pilot: 'L’animateur télécharge le journal de la séance.', copilot: 'L’animateur télécharge le journal de la séance.' },
      needs: [{ event: 'logDownloaded', by: 'any' }],
      actors: [{ who: 'system', action: 'emit', value: 'logDownloaded', afterMs: 2000 }],
      aid: ['Le journal est téléchargeable.', 'Le lien est dans la section Scénario de /admin.', 'Touchez Télécharger le journal.'],
      observe: ['Le journal est-il exploitable sans second ordinateur ?'],
    },
  ],
};
