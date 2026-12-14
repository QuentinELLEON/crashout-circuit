/**
 * Réglage unique du bouton TUTORIEL de l'accueil (issue #77).
 * Le tutoriel (règles, overlay, commandes, tests) est conservé ; seul son bouton est masqué en séance normale.
 * Pour le réactiver en préparation : lancer le serveur avec CRASHOUT_TUTORIAL_BUTTON=1.
 * Liens : server/rules/session/initialState.ts, client-table/renderer/screenOverlays.ts.
 */
export const TUTORIAL_BUTTON_ENABLED: boolean =
  typeof process !== 'undefined' && process.env?.CRASHOUT_TUTORIAL_BUTTON === '1';
