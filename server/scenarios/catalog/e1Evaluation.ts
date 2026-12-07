/**
 * E1 · Évaluation coopérative : séance de 22 à 25 minutes, tâches 5 à 16 du texte de l'équipe, sans les séquences en Magicien d'Oz (13 et 15, hors périmètre).
 * Les consignes sont celles que l'animateur lit ; en mode Évaluation la table et les téléphones n'affichent aucun indice.
 * Liens : docs/ihm-reparties/scenario-evaluation-cooperative.md.
 */
import type { ScenarioDefinition, ScenarioStep } from '../scenarioTypes.js';

/** Raccourci : les deux rôles reçoivent la même consigne. */
const same = (text: string, hint?: string) => ({ pilot: text, copilot: text, ...(hint ? { hint } : {}) });

const STEPS: ScenarioStep[] = [
  {
    id: 'e1-accueil', title: 'Accueil et rôles', stage: 'setup', durationS: 60, completion: 'any',
    text: same('Vous formez les équipes Rose et Cyan et choisissez vos rôles.'),
    needs: [{ event: 'setupConfirmed', by: 'any' }],
    actors: [{ who: 'system', action: 'chooseDevices', afterMs: 800 }, { who: 'system', action: 'confirmSetup', afterMs: 2000 }],
    aid: ['Rappelez que chaque équipe a un pilote et un copilote.', 'Montrez l’écran de préparation des postes.', 'Touchez le bouton de départ une fois les postes prêts.'],
    observe: ['Les participants forment-ils spontanément les équipes ?'],
  },
  {
    id: 'e1-circuit', title: 'Construction collaborative du circuit', stage: 'map', durationS: 120, completion: 'any',
    text: same('Construisez ensemble un circuit complet permettant aux deux équipes de participer à la course.', 'Un circuit de secours est chargé en démonstration.'),
    needs: [{ event: 'trackGenerated', by: 'any' }],
    actors: [{ who: 'system', action: 'markCircuit', value: 'trackGenerated', afterMs: 1500 }],
    aid: ['Redonnez la consigne : un circuit pour les deux équipes.', 'Les zones de départ sont marquées sur la table.', 'Tracez du premier point au second avec un doigt.'],
    observe: ['Compréhension des zones et jonctions', 'Communication entre les joueurs', 'Utilisation du tracé fantôme', 'Erreurs de tracé', 'Compréhension des retours visuels'],
  },
  {
    id: 'e1-auto', title: 'Direction en mode automatique', stage: 'race', durationS: 90, completion: 'both',
    text: { pilot: 'Pilotes, essayez de prendre en main votre véhicule et de lui faire suivre la piste.', copilot: 'Suivez la voiture de votre pilote.' },
    demo: 'steer',
    needs: [{ event: 'steerLeft' }, { event: 'steerRight' }],
    actors: [{ who: 'pilot', action: 'steerTest', afterMs: 900 }],
    aid: ['Les pilotes dirigent, la voiture avance seule.', 'Les flèches sont au bord de votre poste.', 'Touchez la flèche gauche puis la flèche droite.'],
    observe: ['Avancement automatique', 'Découverte des flèches et de leur sens', 'Réactivité perçue', 'Texte « PILOTAGE AUTO »'],
  },
  {
    id: 'e1-manuel', title: 'Passage en conduite manuelle', stage: 'race', durationS: 120, completion: 'both', ordered: true,
    text: { pilot: 'Passez en conduite manuelle et faites avancer votre véhicule sur la piste.', copilot: 'Votre pilote passe en conduite manuelle.' },
    demo: 'pedal',
    needs: [{ event: 'driveMode', value: 'pedal' }, { event: 'pedalUsed' }],
    actors: [{ who: 'pilot', action: 'toggleDrive', afterMs: 1500 }, { who: 'pilot', action: 'pedal', afterMs: 3000 }],
    aid: ['Le mode de pilotage se change depuis votre poste.', 'Le libellé du mode est près des flèches.', 'Touchez le libellé : une pédale apparaît, maintenez-la.'],
    observe: ['Découverte du changement de mode', 'Utilisation simultanée de la pédale et des flèches', 'Confort et charge du pilote'],
  },
  {
    id: 'e1-libre', title: 'Première course libre', stage: 'race', durationS: 90, completion: 'both',
    text: same('Choisissez le mode de pilotage que vous préférez et faites progresser votre équipe.'),
    needs: [{ event: 'checkpoint', count: 3 }],
    aid: ['Faites avancer votre voiture sur le circuit.', 'Suivez la piste jusqu’aux portiques.', 'Franchissez trois portiques de la piste.'],
    observe: ['Mode choisi', 'Communication entre les partenaires', 'Activité du copilote', 'Compréhension des rôles'],
  },
  {
    id: 'e1-boost', title: 'Création d’une zone de boost', stage: 'race', durationS: 150, completion: 'both', ordered: true,
    text: { pilot: 'Votre équipe vient de récupérer un bonus : ramassez-le puis traversez la zone.', copilot: 'Votre équipe vient de récupérer un bonus. Utilisez-le pour accélérer votre véhicule.', hint: 'Armez avec POWER, puis posez au moins trois doigts.' },
    demo: 'boost',
    setup: { pickup: 'boost' },
    needs: [{ event: 'pickup' }, { event: 'itemArmed' }, { event: 'boostGate' }, { event: 'boostHit' }],
    keep: [{ rule: 'armed', from: 1, until: 2 }, { rule: 'gate', from: 2, until: 3 }],
    actors: [{ who: 'pilot', action: 'collect', afterMs: 600, staggerMs: 14000 }, { who: 'copilot', action: 'power', until: 'itemArmed', afterMs: 3500, staggerMs: 14000 }, { who: 'copilot', action: 'boostGate', until: 'boostGate', afterMs: 5000, staggerMs: 14000 }],
    aid: ['Le bonus passe du pilote au copilote.', 'Le bonus est dans la réserve du copilote.', 'Posez trois doigts sur la piste devant la voiture.'],
    observe: ['Transfert pilote-copilote', 'Nombre de doigts spontané', 'Compréhension des sommets', 'Placement de la zone', 'Distinction entre boost et pédale'],
  },
  {
    id: 'e1-lance', title: 'Lance-pierre', stage: 'race', durationS: 120, completion: 'both', ordered: true,
    text: { pilot: 'Évitez la zone d’impact des pierres.', copilot: 'Votre équipe vient de récupérer un nouveau pouvoir. Essayez de l’utiliser contre l’autre véhicule.' },
    demo: 'sling',
    setup: { pickup: 'slingshot' },
    needs: [{ event: 'pickup' }, { event: 'itemArmed' }, { event: 'stoneWarning' }],
    keep: [{ rule: 'armed', from: 1, until: 2 }],
    actors: [{ who: 'pilot', action: 'collect', afterMs: 600, staggerMs: 14000 }, { who: 'copilot', action: 'power', until: 'itemArmed', afterMs: 3500, staggerMs: 14000 }, { who: 'copilot', action: 'sling', until: 'stoneWarning', afterMs: 5000, staggerMs: 14000 }],
    aid: ['Le nouveau pouvoir se prépare comme le boost.', 'Armez avec POWER puis visez la voiture adverse.', 'Deux doigts fixes, tirez avec le troisième puis relâchez.'],
    observe: ['Transfert du pouvoir', 'Distinction avec la zone de boost', 'Geste à trois doigts', 'Visée', 'Compréhension de l’impact'],
  },
  {
    id: 'e1-reparation', title: 'Réparation coopérative', stage: 'race', durationS: 90, completion: 'both',
    text: same('Votre véhicule est en panne. Remettez-le en course ensemble.', 'Maintenez vos deux clés ensemble.'),
    demo: 'repair',
    setup: { breakdown: { gapMs: 0 } },
    needs: [{ event: 'repairDone' }],
    actors: [{ who: 'copilot', action: 'repair', until: 'repairDone', afterMs: 2000 }],
    aid: ['Il faut remettre le véhicule en course à deux.', 'Chaque poste a une clé de réparation.', 'Maintenez les deux clés ensemble jusqu’au remplissage.'],
    observe: ['Découverte des zones de réparation', 'Compréhension de la simultanéité', 'Coordination', 'Reprise du pilotage'],
  },
  {
    id: 'e1-piste', title: 'Adaptation de la piste', stage: 'race', durationS: 120, completion: 'any',
    text: { pilot: 'Le passage est devenu difficile : suivez la piste qui change.', copilot: 'Le passage est devenu difficile. Essayez d’aider votre pilote à franchir cette zone.' },
    demo: 'borderPull',
    needs: [{ event: 'trackDeformed', by: 'any' }],
    actors: [{ who: 'copilot', action: 'borderPull', team: 'A', afterMs: 2500 }],
    aid: ['Cherchez comment faciliter le passage.', 'La piste se manipule par son bord.', 'À deux doigts, tirez le bord de la piste.'],
    observe: ['Recherche de solution', 'Découverte de la bordure manipulable', 'Adaptation du pilote', 'Coopération entre les rôles'],
  },
  {
    id: 'e1-finale', title: 'Manche finale libre', stage: 'race', durationS: 180, completion: 'any',
    text: same('Utilisez librement ce que vous avez découvert pour terminer la course avec votre équipe.'),
    needs: [{ event: 'checkpoint', by: 'any', count: 8 }],
    aid: ['Aucune consigne : l’animateur n’impose ni vainqueur, ni pouvoir, ni mode.', 'Aucune indication.', 'Aucune indication.'],
    observe: ['Réutilisation de la zone de boost', 'Stratégies développées', 'Équilibre entre les rôles', 'Changement du mode de conduite', 'Fonctionnalités ignorées'],
  },
];

export const E1: ScenarioDefinition = {
  id: 'E1',
  title: 'Évaluation coopérative',
  summary: 'Séance de 22 à 25 minutes à quatre : circuit, conduite automatique puis manuelle, boost, lance-pierre, réparation, piste, manche libre.',
  durationMin: 22,
  devices: ['table', 'téléphones'],
  notion: 'Pattern de déroulement, territoires, transition de territoire, complémentarité pilote / copilote',
  start: 'setup',
  drawCircuit: 'eval',
  steps: STEPS,
};
