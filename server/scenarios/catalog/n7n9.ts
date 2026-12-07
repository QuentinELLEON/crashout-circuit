/**
 * N7 · Regarder où ? (questions sur la table puis sur le téléphone) et N9 · Dessiner à quatre mains (création du circuit).
 * Notions N7 : perte d'attention, lisibilité à distance, complémentarité. Notions N9 : territoire de groupe, conscience spatiale, tâche compétitive et collaborative.
 * Liens : docs/ihm-reparties/scenarios-demonstration.md (N7, N9).
 */
import type { ScenarioDefinition, ScenarioStep, StepQuestion, StepSetup } from '../scenarioTypes.js';

/** Une étape de question : la réponse est donnée sur la table ou sur le téléphone, l'équipe visée étant la seule à répondre. */
function ask(id: string, question: Omit<StepQuestion, 'id'>, setup: StepSetup, observe: string): ScenarioStep {
  return {
    id: `n7-${id}`, title: question.text, stage: 'race', durationS: 45, completion: 'any',
    text: { pilot: 'Gardez votre voiture en piste, puis répondez.', copilot: 'Répondez à la question.' },
    setup,
    needs: [{ event: 'answer', team: question.team }],
    question: { id: `n7-${id}`, ...question },
    actors: [{ who: 'copilot', action: 'answer', team: question.team, afterMs: 2500 }],
    aid: ['Une question est posée sur la table ou le téléphone.', 'Regardez l’endroit où la question est affichée.', 'Touchez la réponse choisie.'],
    observe: [observe, 'Regards table ↔ téléphone', 'Voiture sortie de piste pendant la lecture'],
  };
}

export const N7: ScenarioDefinition = {
  id: 'N7',
  title: 'Regarder où ?',
  summary: 'Pendant la course, une question apparaît tantôt sur la table, tantôt sur le téléphone : on mesure où les informations critiques sont lues.',
  durationMin: 4,
  devices: ['table', 'téléphones'],
  notion: 'Perte d’attention, lisibilité à distance, complémentarité table / téléphone, surcharge',
  start: 'race',
  drawCircuit: 'never',
  steps: [
    ask('armee', { text: 'Quelle équipe a un bonus armé ?', choices: ['Cyan', 'Rose', 'Aucune'], expected: 0, team: 'A', device: 'table' },
      { stock: { item: 'slingshot', armed: true } }, 'Le bonus armé est-il lu sur la table ?'),
    ask('etat', { text: 'Quel est l’état de votre voiture ?', choices: ['En course', 'En panne'], expected: 0, team: 'B', device: 'phone' },
      { clear: true }, 'L’état de la voiture est-il lu sans quitter la table des yeux ?'),
    ask('stock', { text: 'Combien de bonus avez-vous en réserve ?', choices: ['Aucun', 'Un', 'Deux'], expected: 1, team: 'A', device: 'phone' },
      { stock: { item: 'boost' } }, 'La réserve du copilote est-elle lue sur le téléphone ?'),
    ask('type', { text: 'Quel bonus est armé chez cyan ?', choices: ['Lance-pierre', 'Accélération', 'Aucun'], expected: 0, team: 'B', device: 'table' },
      { stock: { item: 'slingshot', armed: true } }, 'Le type du bonus armé est-il lu à distance ?'),
  ],
};

/** Étape de N9 : les contacts du dessin sont ceux de la création de circuit, validés par le serveur. */
export const N9: ScenarioDefinition = {
  id: 'N9',
  title: 'Dessiner à quatre mains',
  summary: 'Cyan place un point, rose place l’autre, chacun dessine sa moitié du circuit, puis le circuit est généré.',
  durationMin: 3,
  devices: ['table'],
  notion: 'Territoire de groupe, conscience spatiale, tâche compétitive et collaborative',
  start: 'map',
  drawCircuit: 'eval',
  steps: [
    {
      id: 'n9-ancres', title: 'Placer les deux points de raccord', stage: 'map', durationS: 60, completion: 'any',
      text: { pilot: 'Placez les deux points de raccord depuis vos bords.', copilot: 'Placez les deux points de raccord depuis vos bords.' },
      needs: [{ event: 'anchorPlaced', by: 'any' }],
      actors: [{ who: 'system', action: 'markCircuit', value: 'anchorPlaced', afterMs: 1200 }],
      aid: ['Les deux équipes posent les deux points.', 'Les points se posent de chaque côté de la table.', 'Touchez la table avec un doigt par point.'],
      observe: ['Chaque joueur lit-il le texte qui lui est destiné sans tourner la tête ?'],
    },
    {
      id: 'n9-traces', title: 'Dessiner chacun sa moitié', stage: 'map', durationS: 90, completion: 'both', ordered: true,
      text: { pilot: 'Cyan dessine sa moitié, puis rose dessine la sienne.', copilot: 'Cyan dessine sa moitié, puis rose dessine la sienne.' },
      needs: [{ event: 'strokeAccepted', team: 'A' }, { event: 'strokeAccepted', team: 'B' }],
      actors: [{ who: 'system', action: 'markCircuit', value: 'strokeAccepted', team: 'A', afterMs: 1500 }, { who: 'system', action: 'markCircuit', value: 'strokeAccepted', team: 'B', afterMs: 3000 }],
      aid: ['Chaque équipe dessine à tour de rôle.', 'Le tracé relie les deux points.', 'Glissez le doigt d’un point à l’autre.'],
      observe: ['Les refus de tracé sont-ils compris ?'],
    },
    {
      id: 'n9-circuit', title: 'Générer le circuit', stage: 'map', durationS: 30, completion: 'any',
      text: { pilot: 'Validez : le circuit est généré.', copilot: 'Validez : le circuit est généré.' },
      needs: [{ event: 'trackGenerated', by: 'any' }],
      actors: [{ who: 'system', action: 'markCircuit', value: 'trackGenerated', afterMs: 1200 }],
      aid: ['Les deux moitiés sont tracées.', 'Le bouton de validation est au centre.', 'Touchez le bouton de validation.'],
      observe: ['Un circuit roulable est-il obtenu ?'],
    },
  ],
};
