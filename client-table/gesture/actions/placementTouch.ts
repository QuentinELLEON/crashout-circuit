/**
 * Pose tactile des tangibles : regroupement des contacts attendus et confirmation envoyée au serveur.
 * Liens : server/tangibles/tangibleTouch.ts, server/tangibles/tangibles.ts.
 * Fonctions appelées par les méthodes de GestureRecognizer (server/GestureRecognizer.ts), qui garde l'état et délègue ici.
 */
import { tablePanels } from '../../../server/tableStations.js';
import type { Vec2 } from '../../../server/types.js';
import { tangibleTouchPose, tangibleTouchCount, TANGIBLE_SETTLE_MS } from '../../../server/tangibles/tangibleTouch.js';
import { tangibleDefinition } from '../../../server/tangibles/tangibles.js';
import type { GestureRecognizer } from '../GestureRecognizer.js';

/** Envoie une seule confirmation de pose après validation des contacts attendus (2 pour un pylône, 3 pour le mur). */
export function sendTangiblePlacement(recognizer: GestureRecognizer, points: Vec2[]): void {
  const pending=recognizer.pendingPlacement, s=recognizer.state;
  if(!pending||!s||recognizer.placementSent)return;
  const definition=tangibleDefinition(pending.id);
  if(!definition||!tangibleTouchPose(definition.kind,points,s.params, tablePanels(s)))return;
  for(const c of recognizer.contacts.values())if(c.zone==='tangible')c.consumed=true;
  recognizer.placementSent=true;
  recognizer.send({type:'TangibleTouchPlaced',id:pending.id,token:pending.token,points:points.map(p=>({...p}))});
}

/** Regroupe les contacts récents du tangible et programme la confirmation si la prise est suffisamment stable. */
export function updateTangibleContacts(recognizer: GestureRecognizer): void {
  const pending=recognizer.pendingPlacement,s=recognizer.state;
  if(!pending||!s)return;
  const definition=tangibleDefinition(pending.id)!;
  const expected=tangibleTouchCount(definition.kind);
  const touches=recognizer.placementRecent;
  if(touches.length>expected){/* Consomme les contacts ambigus pour qu’ils ne déclenchent aucun autre geste. */ touches.forEach(c=>{c.consumed=true;});recognizer.placementRejected=true;}
  const points=recognizer.placementMousePoints.length?recognizer.placementMousePoints:touches.map(/* Prépare les coordonnées des contacts de l’aperçu tangible. */ c=>({x:c.x,y:c.y}));
  const valid=points.length===expected&&!!tangibleTouchPose(definition.kind,points,s.params, tablePanels(s));
  recognizer.view.tangibleTouch={points,valid};
  if(touches.length!==expected||!valid||recognizer.placementRejected||recognizer.placementSent||touches.some(/* Écarte une prise dont un contact a déjà servi à une autre confirmation. */ c=>c.consumed)){
    if(recognizer.placementTimer)clearTimeout(recognizer.placementTimer);
    recognizer.placementTimer=null;return;
  }
  if(recognizer.placementTimer)return; // Small touch jitter must not postpone placement forever.
  const token=pending.token;
  recognizer.placementTimer=setTimeout(/* Confirme la prise restée stable si le même jeton de pose est toujours attendu. */ ()=>{
    recognizer.placementTimer=null;
    if(recognizer.pendingPlacement?.token===token && !recognizer.placementRejected && !recognizer.placementSent && touches.every(/* Vérifie que tous les contacts appartiennent encore à la prise en attente. */ c=>recognizer.placementRecent.includes(c)&&!c.consumed))
      sendTangiblePlacement(recognizer, touches.map(c=>({x:c.x,y:c.y})));
  },TANGIBLE_SETTLE_MS);
}
