/**
 * Traduit les commandes des téléphones dans l'équipe et le rôle attribués par le serveur.
 * Liens : server/net/GameServer.ts, server/rules/session/playerSeats.ts.
 */
import type { ClientMessage, SeatId, Team } from '../types.js';
import { isThemeId } from '../protocol/theme.js';
import type { GameRules } from '../rules/GameRules.js';
import { tangibleDefinition } from '../tangibles/tangibles.js';

/** Déduit l'équipe d'une place attribuée. */
export function seatTeam(seat: SeatId): Team {
  return seat.startsWith('A-') ? 'A' : 'B';
}

/** Distingue les commandes de conduite des commandes du copilote. */
export function isPilotSeat(seat: SeatId): boolean {
  return seat.endsWith('-pilot');
}

/** Applique une commande mobile autorisée et signale un éventuel appui de réparation. */
export function handlePlayerCommand(rules: GameRules, seat: SeatId, msg: ClientMessage): boolean {
  if (msg.type === 'StartSolo') {
    if (seat === 'A-pilot') rules.startSolo();
    return false;
  }
  if (rules.state.soloTest && seat === 'A-pilot' && msg.type === 'SetTheme' && rules.state.developerTools && isThemeId(msg.theme)) {
    rules.state.theme = msg.theme;
    rules.host.broadcastFull();
    return false;
  }
  if (rules.state.soloTest && msg.type !== 'PilotInput' && msg.type !== 'ToggleDriveMode') return false;
  const team = seatTeam(seat);
  const pilot = isPilotSeat(seat);
  switch (msg.type) {
    case 'SetAccessibility':
      if (rules.state.scenario?.guide?.seat === seat) break;
      if (!pilot && typeof msg.on === 'boolean' && Boolean(rules.state.seats[seat].accessible) !== msg.on) {
        rules.state.seats[seat].accessible = msg.on;
        rules.host.broadcastFull();
      }
      break;
    case 'PilotInput':
      if (pilot) rules.onPilotInput(team, msg);
      break;
    case 'ToggleDriveMode':
      if (pilot) rules.toggleDriveMode(team);
      break;
    case 'Power':
      if (!pilot) armFromPhone(rules, seat, msg);
      break;
    case 'ScenarioAnswer':
      rules.scenario?.answer(team, msg.choice);
      break;
    case 'TangiblePrepare':
      if (!pilot && !rules.state.scenario?.guide && !rules.state.tangiblePlacement) {
        rules.prepareTangiblePlacement(msg.id, seat);
      }
      break;
    case 'TangiblePlacementCancel':
      if (!pilot && rules.state.tangiblePlacement?.seat === seat) rules.cancelTangiblePlacement();
      break;
    case 'TangibleControl':
      if (!pilot && !rules.state.scenario?.guide) applyCopilotTangible(rules, msg);
      break;
    case 'TangibleRemoved':
      if (!pilot) removeCopilotTangible(rules, seat, msg);
      break;
    case 'PadHold':
      if (typeof msg.on !== 'boolean') return false;
      rules.onPadHold({ ...msg, team, role: pilot ? 'pilot' : 'copilot' });
      return msg.on;
  }
  return false;
}

/** Neutralise les entrées lors d'une déconnexion ou d'un transfert de place. */
export function releasePlayerControls(rules: GameRules, seat: SeatId): void {
  const pad = rules.state.repairPads[seat];
  if (isPilotSeat(seat)) rules.inputs[pad.team] = { throttle: 0, steer: 0 };
  pad.held = false;
  pad.startedAt = 0;
  if (rules.state.tangiblePlacement?.seat === seat) rules.cancelTangiblePlacement();
}

/** Distingue un armement du téléphone d'un boost immédiat ou d'un bouton de table. */
function armFromPhone(rules: GameRules, seat: SeatId, msg: Extract<ClientMessage, { type: 'Power' }>): void {
  const team = seatTeam(seat), car = rules.state.cars[team], guide = rules.state.scenario?.guide;
  if (guide && guide.seat !== seat) return;
  const version = car.itemArmVersion;
  rules.onPower(team, { ...msg, team, role: 'copilot' });
  if (car.itemArmVersion > version && car.heldItem) rules.scenarioEvent({ kind: 'phoneArmed', team, seat, value: car.heldItem });
}

/** Autorise les commandes des objets déjà posés et protège les poses Oz en cours. */
function applyCopilotTangible(rules: GameRules, msg: Extract<ClientMessage, { type: 'TangibleControl' }>): void {
  if (!tangibleDefinition(msg.id) || rules.state.tangiblePlacement?.id === msg.id) return;
  if (msg.action === 'activate' || msg.action === 'deactivate') rules.onTangibleControl(msg);
}

/** Valide le retrait avant de reprendre l'exercice et confirme le retour en réserve. */
function removeCopilotTangible(rules: GameRules, seat: SeatId, msg: Extract<ClientMessage, { type: 'TangibleRemoved' }>): void {
  const { state } = rules, { id } = msg;
  if (!tangibleDefinition(id) || state.tangibles[id]?.status !== 'placed' || state.tangiblePlacement?.id === id) return;
  if (state.scenario?.guide && (!state.seats[seat]?.accessible || state.phase !== 'RACE'
    || !rules.scenario?.resumeForInput(msg, seat))) return;
  rules.onTangibleRemoved(msg);
  if (rules.state.tangibles[id]?.status === 'parked') {
    rules.scenarioEvent({ kind: 'remoteRemoved', seat, team: seatTeam(seat), value: id });
  }
}
