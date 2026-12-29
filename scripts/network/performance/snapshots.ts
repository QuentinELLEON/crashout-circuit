/** Vérifie le rattrapage de piste sans file d'attente de snapshots périmés. */
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { StateSync } from '../../../client-shared/net.js';
import { createInitialState } from '../../../server/rules/GameRules.js';
import { MAX_SOCKET_BACKLOG, publishState } from '../../../server/net/snapshots/StateSnapshots.js';
import { generatePreset } from '../../../server/track/MapGenerator.js';
import type { StateMsg } from '../../../server/types.js';

function client() {
  const messages: string[] = [];
  const connection = { trackVersion: -1, ws: {
    readyState: WebSocket.OPEN as WebSocket['readyState'], bufferedAmount: 0,
    send: (packet: string) => { messages.push(packet); },
    terminate: () => { connection.ws.readyState = WebSocket.CLOSED; },
  } };
  return { connection, messages, latest: () => JSON.parse(messages.at(-1)!) as StateMsg };
}

const state = createInitialState();
state.track = generatePreset();
const fast = client(), steady = client(), slow = client(), hard = client();
const clients = [fast.connection, steady.connection, slow.connection, hard.connection];
const clock = Date.now();
publishState(clients, state, clock);
assert.ok(fast.latest().state.track);
assert.equal(fast.messages[0], steady.messages[0]);
const sync = new StateSync();
sync.apply(slow.latest().state, clock);

slow.connection.ws.bufferedAmount = 256 * 1024;
hard.connection.ws.bufferedAmount = MAX_SOCKET_BACKLOG + 1;
for (let frame = 1; frame <= 120; frame++) {
  state.trackVersion++;
  state.track.centerline[0].x += 1;
  publishState(clients, state, clock + frame);
}
assert.equal(slow.messages.length, 1, 'aucune image obsolète en file');
assert.equal(hard.connection.ws.readyState, WebSocket.CLOSED);
assert.equal(fast.messages.length, 121);
slow.connection.ws.bufferedAmount = 0;
publishState(clients, state, clock + 121);
assert.equal(fast.latest().state.track, null);
assert.equal(fast.messages.at(-1), steady.messages.at(-1));
const recovered = sync.apply(slow.latest().state, clock + 121);
assert.equal(recovered.track?.centerline[0].x, state.track.centerline[0].x);
assert.equal(recovered.trackVersion, state.trackVersion);
publishState(clients, state, clock + 122);
assert.equal(slow.latest().state.track, null);
assert.deepEqual(sync.apply(slow.latest().state, clock + 122).track, recovered.track);
console.log('✓ Snapshots : 120 images écartées, rattrapage de la piste et coupure de la file saturée');
