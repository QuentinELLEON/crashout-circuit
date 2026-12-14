/**
 * Journal horodaté d'un scénario : entrées d'étape, événements validés, usages de « Passer », niveaux d'aide et observations.
 * Exportable en JSON ou en CSV par /api/scenario-log (téléchargement depuis /admin).
 * Liens : server/scenarios/ScenarioEngine.ts, server/index.ts.
 */
import type { Team } from '../types.js';

/** Nature d'une ligne du journal. */
export type ScenarioLogKind = 'start' | 'enter' | 'need' | 'complete' | 'skip' | 'aid' | 'relapse' | 'actor' | 'answer' | 'note' | 'finish' | 'stop' | 'hold' | 'try';

/** Une ligne du journal : horloge du serveur, étape, équipe et niveau d'aide au moment où elle a été écrite. */
export interface ScenarioLogEntry {
  t: number;
  scenario: string;
  mode: 'demo' | 'eval';
  step: string;
  stepIndex: number;
  team: Team | '';
  aid: number;
  kind: ScenarioLogKind;
  detail: string;
}

const COLUMNS: Array<keyof ScenarioLogEntry> = ['t', 'scenario', 'mode', 'step', 'stepIndex', 'team', 'aid', 'kind', 'detail'];

/** Protège une cellule CSV : guillemets doublés, et préfixe contre l'interprétation d'une formule par un tableur. */
function cell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Convertit le journal en CSV, une ligne par entrée, avec l'heure en ISO pour la lecture humaine. */
export function scenarioLogCsv(entries: readonly ScenarioLogEntry[]): string {
  const rows = entries.map(entry => COLUMNS.map(column => cell(column === 't' ? new Date(entry.t).toISOString() : entry[column])).join(','));
  return [COLUMNS.join(','), ...rows].join('\n') + '\n';
}

/** Compte les usages de « Passer » par étape et par équipe pour le compte rendu de séance. */
export function skipUsage(entries: readonly ScenarioLogEntry[]): Array<{ step: string; team: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind === 'skip') counts.set(`${entry.step}|${entry.team}`, (counts.get(`${entry.step}|${entry.team}`) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => { const [step, team] = key.split('|'); return { step, team, count }; });
}
