/**
 * Panneau « Scénarios » de /admin : lancer un scénario dans un mode, suivre l'étape (consigne à lire, observations, aides),
 * passer l'étape d'une équipe, fixer le niveau d'aide, noter une observation, arrêter et télécharger le journal.
 * Liens : client-shared/scenarioLessons.ts, server/net/local/adminHttp.ts, server/index.ts (/api/scenario-log).
 * Référencé par client-admin/main.ts.
 */
import { TEAM_LABEL } from '../client-shared/seatLabels.js';
import { currentScenarioStep, scenarioDefinition } from '../client-shared/scenarioLessons.js';
import { SCENARIOS, supportsScenarioMode } from '../server/scenarios/catalog/index.js';
import type { GameState, Team } from '../server/types.js';

type Send = (message: Record<string, unknown>) => Promise<void>;
type Snapshot = Pick<GameState, 'phase' | 'scenario'>;

const AID_LABEL = ['0 · Aucune aide', '1 · Reformulation', '2 · Zone indiquée', '3 · Geste montré', '4 · Intervention technique'];
const el = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!;

/** Remplit une liste de lignes de texte sans conserver l'ancien contenu. */
function fillList(list: HTMLElement, lines: string[]): void {
  list.replaceChildren(...lines.map(text => { const item = document.createElement('li'); item.textContent = text; return item; }));
}

/** Crée un bouton d'action de l'animateur. */
function button(label: string, onClick: () => void): HTMLButtonElement {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = label;
  control.addEventListener('click', onClick);
  return control;
}

/** Prépare le menu de lancement, la saisie d'observation et les commandes générales du panneau. */
export function initScenarioPanel(send: Send): (snapshot: Snapshot) => void {
  const select = el<HTMLSelectElement>('scenario-id'), mode = el<HTMLSelectElement>('scenario-mode');
  const fillScenarios = (): void => {
    const selected = select.value, chosenMode = mode.value === 'eval' ? 'eval' : 'demo';
    const choices = SCENARIOS.filter(def => supportsScenarioMode(def, chosenMode));
    select.replaceChildren(...choices.map(def => new Option(`${def.id} · ${def.title} (${def.durationMin} min)`, def.id)));
    if (choices.some(def => def.id === selected)) select.value = selected;
  };
  mode.addEventListener('change', fillScenarios);
  fillScenarios();
  el('scenario-start').addEventListener('click', () => void send({ action: 'scenario', id: select.value, mode: mode.value }));
  el('scenario-stop').addEventListener('click', () => void send({ action: 'scenarioStop' }));
  const note = el<HTMLInputElement>('scenario-note-text');
  el('scenario-note-save').addEventListener('click', () => {
    if (!note.value.trim()) return;
    void send({ action: 'scenarioNote', text: note.value }).then(() => { note.value = ''; });
  });
  const teams = el('scenario-teams');
  for (const team of ['A', 'B'] as const) teams.append(teamControls(team, send));
  let key = '';
  return snapshot => {
    const sc = snapshot.scenario;
    el('scenario-launch').hidden = !!sc;
    el('scenario-run').hidden = !sc;
    el('scenario-live').hidden = !sc || sc.finished;
    if (!sc) { key = ''; return; }
    const step = currentScenarioStep(snapshot as GameState), def = scenarioDefinition(snapshot as GameState);
    const waiting = sc.guide?.pausedAt !== undefined ? ' · En attente du geste'
      : sc.guide && !sc.guide.ready ? ' · En attente du téléphone copilote' : '';
    el('scenario-current').textContent = sc.finished ? `${def?.title ?? sc.id} · terminé`
      : `${sc.id} · ${sc.mode === 'demo' ? 'Démonstration' : 'Évaluation'} · étape ${sc.step + 1}/${sc.steps.length} · ${step?.title ?? ''}${waiting}`;
    for (const team of ['A', 'B'] as const) renderTeam(team, snapshot);
    const next = `${sc.id}|${sc.mode}|${sc.step}|${sc.finished}`;
    if (next === key) return;
    key = next;
    const plain = (text: string): string => text.replace(/\{team\}/g, 'l’équipe').replace(/\{other\}/g, 'l’autre équipe');
    el('scenario-read').textContent = step ? `Pilote : ${plain(step.text.pilot)} — Copilote : ${plain(step.text.copilot)}` : '';
    fillList(el('scenario-observe'), step?.observe ?? []);
    fillList(el('scenario-aid'), step ? [...step.aid.map((text, i) => `Aide ${i + 1} : ${text}`), 'Aide 4 : intervention technique'] : []);
  };
}

/** Commandes d'une équipe : « Passer › » et niveau d'aide. */
function teamControls(team: Team, send: Send): HTMLElement {
  const row = document.createElement('div');
  row.className = 'actions scenario-team';
  row.dataset.team = team;
  const state = document.createElement('span');
  state.className = 'scenario-team-state';
  const aid = document.createElement('select');
  aid.setAttribute('aria-label', `Niveau d'aide ${TEAM_LABEL[team]}`);
  AID_LABEL.forEach((label, level) => aid.add(new Option(label, String(level))));
  aid.addEventListener('change', () => void send({ action: 'scenarioAid', team, level: Number(aid.value) }));
  row.append(state, button(`Passer ${TEAM_LABEL[team].toLowerCase()} ›`, () => void send({ action: 'scenarioSkip', team })), aid);
  return row;
}

/** Montre l'avancement d'une équipe et son niveau d'aide, sans écraser un menu en cours d'usage. */
function renderTeam(team: Team, snapshot: Snapshot): void {
  const row = document.querySelector<HTMLElement>(`.scenario-team[data-team="${team}"]`)!;
  const seat = snapshot.scenario?.guide?.seat;
  row.hidden = !!seat && seat !== `${team}-copilot`;
  const mine = snapshot.scenario!.teams[team];
  const stateText = row.querySelector<HTMLElement>('.scenario-team-state')!;
  stateText.textContent = `${TEAM_LABEL[team]} · ${mine.done ? 'étape validée' : `attentes ${mine.progress.filter(n => n > 0).length}/${mine.progress.length}`}`;
  const aid = row.querySelector<HTMLSelectElement>('select')!;
  if (document.activeElement !== aid) aid.value = String(mine.aid);
}
