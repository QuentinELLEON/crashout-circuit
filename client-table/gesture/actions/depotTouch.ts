/** Relie un appui sur la réserve à l’annonce ou au retrait d’un objet neutre. */
import type { GameState, TangiblePlacementCancelMsg, TangiblePrepareMsg, TangibleRemovedMsg, Vec2 } from '../../../server/types.js';
import { depotPose } from '../../../server/layout.js';
import { TANGIBLES } from '../../../server/tangibles/tangibles.js';

type DepotCommand = Omit<TangiblePrepareMsg, 't'> | Omit<TangiblePlacementCancelMsg, 't'> | Omit<TangibleRemovedMsg, 't'>;

/** Choisit le bouton dessiné à la place de rangement de l'objet. */
export function depotCommandAt(state: GameState, point: Vec2): DepotCommand | null {
  if (state.tangiblePlacementMode !== 'touch' || state.tutorial || state.scenario?.guide || state.soloTest) return null;
  const { logicalWidth, logicalHeight } = state.params;
  const def = TANGIBLES.find(({ id }) => {
    const { x, y } = depotPose(id);
    return Math.hypot(point.x - x * logicalWidth, point.y - y * logicalHeight) <= 43;
  });
  if (!def) return null;
  const { id } = def, pending = state.tangiblePlacement;
  if (pending) return pending.source === 'table' && pending.id === id ? { type: 'TangiblePlacementCancel' } : null;
  return state.tangibles[id]?.status === 'parked' ? { type: 'TangiblePrepare', id } : { type: 'TangibleRemoved', id };
}
