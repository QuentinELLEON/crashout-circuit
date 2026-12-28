/** Diffuse l'état courant sans empiler les images périmées derrière un client lent. */
import { WebSocket } from 'ws';
import type { GameState, StateMsg } from '../../types.js';

const MAX_SNAPSHOT_BACKLOG = 128 * 1024;
export const MAX_SOCKET_BACKLOG = 512 * 1024;

export interface SnapshotClient {
  ws: Pick<WebSocket, 'readyState' | 'bufferedAmount' | 'send' | 'terminate'>;
  trackVersion: number;
}

/** Envoie une variante complète et une variante légère au maximum par envoi. */
export function publishState(clients: Iterable<SnapshotClient>, state: GameState, t: number, full = false): void {
  let completePacket: string | undefined, lightPacket: string | undefined;
  for (const client of clients) {
    const { ws } = client;
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (ws.bufferedAmount > MAX_SOCKET_BACKLOG) { ws.terminate(); continue; }
    if (ws.bufferedAmount > MAX_SNAPSHOT_BACKLOG) continue;
    const complete = full || client.trackVersion !== state.trackVersion;
    const packet = complete ? completePacket ??= encode(state, t) : lightPacket ??= encode({ ...state, track: null }, t);
    ws.send(packet);
    client.trackVersion = state.trackVersion;
  }
}

/** Encode l'image de course commune sans modifier l'état autoritaire. */
function encode(state: GameState, t: number): string {
  return JSON.stringify({ type: 'State', t, state } satisfies StateMsg);
}
