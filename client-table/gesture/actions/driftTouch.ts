/** Convertit un contact parti d'une voiture en prise de drift pendant que le téléphone conduit. */
import type { Team } from '../../../server/types.js';
import { DRIFT_GRIP_RADIUS, driftSwipeSide } from '../../../server/protocol/pilotDrift.js';
import { driftAvailable } from '../../../server/rules/gameplay/drift/driftAvailability.js';
import type { GestureRecognizer } from '../GestureRecognizer.js';
import type { Contact } from '../gestureTypes.js';

/** Distingue la voiture touchée des panneaux et des gestes collectifs déjà prioritaires. */
export function startDriftTouch(recognizer: GestureRecognizer, contact: Contact): boolean {
  const state = recognizer.state;
  if (!state || recognizer.sim || recognizer.borderPull) return false;
  const now = recognizer.view.now();
  let team: Team | undefined, nearest = DRIFT_GRIP_RADIUS;
  for (const candidate of ['A', 'B'] as const) {
    if (!driftAvailable(state, candidate, now)) continue;
    const { pos } = state.cars[candidate];
    const distance = Math.hypot(pos.x - contact.x, pos.y - contact.y);
    if (distance < nearest) { team = candidate; nearest = distance; }
  }
  if (!team) return false;
  for (const existing of recognizer.contacts.values()) if (existing.drift?.team === team) return false;
  const id = ++recognizer.driftSeq;
  contact.zone = 'drift';
  contact.drift = { id, team, angle: state.cars[team].angle, aimed: false };
  recognizer.send({ type: 'PilotDrift', gesture: id, action: 'start', at: { x: contact.x, y: contact.y } });
  return true;
}

/** Envoie le sens une seule fois après le seuil de glissé. */
export function moveDriftTouch(recognizer: GestureRecognizer, contact: Contact): void {
  const at = { x: contact.x, y: contact.y }, drift = contact.drift;
  if (!drift) return;
  if (!drift.aimed && driftSwipeSide({ x: contact.sx, y: contact.sy }, at, drift.angle) !== null) {
    drift.aimed = true;
    recognizer.send({ type: 'PilotDrift', gesture: drift.id, action: 'aim', at });
  }
  recognizer.view.driftStroke[drift.team] = { start: { x: contact.sx, y: contact.sy }, end: at };
}

/** Libère la prise après un relâchement, une annulation ou un changement d’écran. */
export function endDriftTouch(recognizer: GestureRecognizer, contact: Contact): void {
  const drift = contact.drift;
  if (!drift) return;
  recognizer.send({ type: 'PilotDrift', gesture: drift.id, action: 'end' });
  delete recognizer.view.driftStroke[drift.team];
}
