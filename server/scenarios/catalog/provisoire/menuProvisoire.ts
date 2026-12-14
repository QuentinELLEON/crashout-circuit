/**
 * Menu provisoire du menu SCÉNARIOS : six séquences de présentation qui remplacent temporairement les cartes habituelles.
 * Les anciens scénarios (N1 à N10, E1, P0, T1, T2) restent dans le catalogue : l'animateur les lance depuis /admin, et pour
 * rétablir l'ancien menu il suffit de passer `PROVISIONAL_MENU` à false dans server/scenarios/catalog/index.ts.
 * Liens : docs/ihm-reparties/scenarios-provisoires.md.
 */
import type { ScenarioDefinition } from '../../scenarioTypes.js';
import { S1 } from './s1Circuit.js';
import { S2 } from './s2Conduite.js';
import { S3 } from './s3Bonus.js';
import { S4 } from './s4Ecrans.js';
import { S5 } from './s5Spectateur.js';
import { S6 } from './s6Course.js';

/** Les six séquences, dans l'ordre des cartes du menu. */
export const PROVISIONAL_SCENARIOS: readonly ScenarioDefinition[] = [S1, S2, S3, S4, S5, S6];
