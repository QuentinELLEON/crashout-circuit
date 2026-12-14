/**
 * Rythme d'un scénario de démonstration : temps laissé à la lecture de la consigne avant que les rôles simulés agissent,
 * puis pause sur l'étape validée avant d'afficher la suivante.
 * Liens : server/scenarios/ScenarioEngine.ts (pause après validation), server/scenarios/ScenarioActors.ts (délai des acteurs).
 * Ne concerne ni le mode Évaluation (aucun acteur : chaque étape attend les vraies actions des joueurs) ni les tutoriels du copilote.
 */
import type { ScenarioStep } from './scenarioTypes.js';

/** Temps pour repérer l'étape, la démonstration animée et le poste à regarder, avant de lire. */
export const READ_BASE_MS = 4000;

/** Temps de lecture par caractère : environ 18 caractères par seconde, une lecture posée sur une grande table. */
export const READ_MS_PER_CHAR = 55;

/** Plafond du temps de lecture, pour qu'une longue consigne ne bloque pas la démonstration. */
export const READ_MAX_MS = 15_000;

/** Pause sur l'étape validée : le résultat du geste reste visible avant que la consigne suivante n'apparaisse. */
export const VALIDATED_HOLD_MS = 3000;

/** Longueur du plus long texte affiché pendant l'étape : consignes de chaque rôle et équipe, indice, question et réponses. */
function longestText(step: ScenarioStep): number {
  const texts = [step.text, ...Object.values(step.byTeam ?? {})].flatMap(text => Object.values(text ?? {}))
    .filter((text): text is string => typeof text === 'string');
  if (step.question) texts.push(step.question.text, step.question.choices.join(' '));
  return Math.max(0, ...texts.map(text => text.length));
}

/** Temps laissé à la lecture d'une étape avant que le premier rôle simulé n'agisse. */
export function readingMs(step: ScenarioStep): number {
  return Math.min(READ_MAX_MS, READ_BASE_MS + longestText(step) * READ_MS_PER_CHAR);
}
