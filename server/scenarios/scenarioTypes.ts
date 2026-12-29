/**
 * Données déclaratives d'un scénario guidé : étapes, consignes par rôle, événements de validation, mise en place et acteurs simulés.
 * Ce fichier ne contient que des types : le catalogue (server/scenarios/catalog/) et les clients le partagent.
 * Liens : server/scenarios/ScenarioEngine.ts, client-shared/scenarioLessons.ts.
 */
import type { ItemKind, DriveMode, SeatId, Team } from '../types.js';

/** Phase de jeu dans laquelle une étape se déroule ; `ready` est l'écran où le circuit est prêt et attend le bouton de départ. */
export type ScenarioStage = 'setup' | 'map' | 'ready' | 'race';

/** Nomme les événements qui valident une étape : retours de jeu existants, puis événements ajoutés pour les scénarios. */
export type ScenarioEventKind =
  | 'pickup' | 'itemArmed' | 'stoneWarning' | 'boostGate' | 'boostHit' | 'trackDeformed'
  | 'repairDone' | 'carDisabled' | 'checkpoint' | 'wallHit' | 'inkSplat'
  | 'itemStolen' | 'steerLeft' | 'steerRight' | 'driveMode' | 'pedalUsed' | 'paused' | 'resumed'
  | 'deviceChosen' | 'setupConfirmed' | 'seatRefused' | 'seatDisconnected' | 'seatResumed' | 'seatTakenOver'
  | 'anchorPlaced' | 'strokeAccepted' | 'trackGenerated' | 'raceStarted' | 'logDownloaded'
  | 'remotePlaced' | 'remoteMoved' | 'remoteRemoved' | 'remoteRefused' | 'answer' | 'spectatorJoined' | 'emote' | 'viewChanged'
  | 'phoneArmed' | 'boostCrossed' | 'hybridShot' | 'stoneImpact' | 'remoteArc' | 'wiimoteLinked' | 'raceFinished' | 'raceLaunched'
  | 'driftAim' | 'driftBoost';

/** Événement rejouable : un retour de jeu réel ou, à défaut, l'action d'un acteur simulé (champ `by`). */
export interface ScenarioEvent {
  kind: ScenarioEventKind;
  team?: Team;
  seat?: SeatId;
  value?: string | number;
  by?: 'human' | 'actor';
}

/** Désigne l'équipe dont l'événement compte pour une attente. */
export type NeedBy = 'self' | 'other' | 'any';

/** Événement attendu d'une équipe pour valider l'étape ; jamais une minuterie. */
export interface Need {
  event: ScenarioEventKind;
  by?: NeedBy;
  count?: number;
  value?: string | number;
  /** Seule cette équipe doit remplir l'attente ; l'autre n'a rien à faire pour ce critère. */
  team?: Team;
}

/** Consigne courte d'un rôle ; `{team}` et `{other}` sont remplacés par la couleur de l'équipe et celle de l'adversaire. */
export interface StepText {
  pilot: string;
  copilot: string;
  hint?: string;
}

/** Préparation faite à l'entrée d'une étape, comme Tutorial.enter. */
export interface StepSetup {
  /** Stock donné aux deux équipes (null le vide) ; `armed` l'arme aussitôt. */
  stock?: { item: ItemKind | null; armed?: boolean };
  /** Ramassables forcés à ce type, mains vides. */
  pickup?: ItemKind;
  /** Les deux voitures tombent en panne, à réparer à deux ; `gapMs` décale la seconde panne. */
  breakdown?: { gapMs: number; team?: Team; fromTrackEdge?: true };
  /** Les voitures restent en panne en quittant l'étape (l'étape suivante les fait réparer). */
  keepBroken?: boolean;
  /** Retire murs, arcs, zones et pierres. */
  clear?: boolean;
  driveMode?: DriveMode;
}

/** Retour arrière automatique : la règle doit tenir entre les attentes `from` et `until`, sinon l'étape reprend à `from`. */
export interface KeepRule {
  rule: 'armed' | 'gate';
  from: number;
  until: number;
}

/** Action d'un acteur simulé ; chacune passe par les mêmes règles qu'un joueur. */
export type ActorAction =
  | 'steerTest' | 'toggleDrive' | 'pedal' | 'collect' | 'power' | 'boostGate' | 'sling' | 'repair'
  | 'borderPull' | 'chooseDevices' | 'confirmSetup' | 'markCircuit' | 'answer' | 'remotePlace'
  | 'disconnectSeat' | 'resumeSeat' | 'pause' | 'emit' | 'repairPilot';

/** Un rôle non tenu par un humain peut exécuter ceci après `afterMs` ; en mode Évaluation aucun acteur n'agit. */
export interface ActorCue {
  who: 'pilot' | 'copilot' | 'system';
  action: ActorAction;
  afterMs?: number;
  /** Événement émis par l'action `emit` ou valeur de l'action. */
  value?: ScenarioEventKind | string;
  /** Équipe visée ; par défaut les deux. */
  team?: Team;
  /** L'acteur recommence toutes les 800 ms tant que cette attente n'est pas remplie par l'équipe (le geste a pu précéder le ramassage). */
  until?: ScenarioEventKind;
  retryMs?: number;
  /** Retard ajouté à l'équipe rose : un seul stock peut être armé à la fois, les équipes passent l'une après l'autre. */
  staggerMs?: number;
}

/** Question de compréhension liée à une étape. */
export interface StepQuestion {
  id: string;
  text: string;
  choices: string[];
  /** Indice de la réponse attendue, utilisé par l'acteur de démonstration. */
  expected: number;
  team: Team;
  device: 'table' | 'phone';
}

/** Démonstrations animées disponibles ; ce sont des gestes du tutoriel, dessinés par client-shared/ui/gestureDemos.ts. */
export type ScenarioDemo = 'boost' | 'borderPull' | 'identify' | 'pedal' | 'pickup' | 'power' | 'repair' | 'sling' | 'steer' | 'wall';

/** Décrit une étape : consigne par rôle, démonstration, validation, mise en place, retours arrière, aide et observations. */
export interface ScenarioStep {
  id: string;
  title: string;
  stage: ScenarioStage;
  /** Équipe dont le poste est mis en avant, quand l'attente porte sur l'autre équipe (joueur seul face à un adversaire simulé). */
  focusTeam?: Team;
  durationS: number;
  text: StepText;
  /** Variantes de consigne propres à une équipe (rôles différents selon le poste). */
  byTeam?: Partial<Record<Team, Partial<StepText>>>;
  /** Nom de démonstration animée partagée par la table et le téléphone copilote. */
  demo?: ScenarioDemo;
  /** Présente la consigne à l'arrêt et reprend au premier geste attendu. */
  pauseBefore?: boolean;
  /** Bonus exigé au début de l'exercice et restauré après un essai à recommencer. */
  guideStock?: { item: ItemKind; armed: boolean };
  needs: Need[];
  /** `both` : chaque équipe valide ; `any` : une équipe suffit. */
  completion: 'both' | 'any';
  /** Les attentes ne comptent que dans l'ordre indiqué. */
  ordered?: boolean;
  setup?: StepSetup;
  keep?: KeepRule[];
  actors?: ActorCue[];
  question?: StepQuestion;
  /** Niveaux d'aide 1 (reformuler), 2 (zone), 3 (geste) ; le niveau 4 est une intervention technique. */
  aid: [string, string, string];
  observe: string[];
}

/** Décrit un scénario complet. */
export interface ScenarioDefinition {
  id: string;
  title: string;
  summary: string;
  durationMin: number;
  devices: string[];
  notion: string;
  /** Phase de départ : préparation des postes, création du circuit ou course directe sur le circuit prédéfini. */
  start: 'setup' | 'map' | 'race';
  /** Qui dessine le circuit : jamais (circuit prédéfini), les humains en Évaluation seulement, ou toujours. */
  drawCircuit: 'never' | 'eval' | 'always';
  /** Parcours de démonstration destiné à un poste copilote sur téléphone. */
  copilotTutorial?: 'classic' | 'accessible';
  /** La course se termine normalement (tours à faire, résultat) au lieu de rester sans fin ; l'événement `raceFinished` le signale. */
  endsRace?: boolean;
  /** Le bouton « Lancer la course » termine le scénario (événement `raceLaunched`) sans démarrer la course : le circuit dessiné reste affiché derrière l'écran de fin. */
  endsAtLaunch?: boolean;
  /** Les rôles adverses sont joués par des acteurs simulés, qui n'existent qu'en Démonstration : le scénario n'a pas de mode Évaluation. */
  demoOnly?: boolean;
  steps: ScenarioStep[];
}
