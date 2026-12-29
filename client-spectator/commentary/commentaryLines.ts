/** Répliques courtes pour le direct et interventions plus posées pour l'analyse. */
import type { RaceIncident } from '../../server/protocol/raceView.js';
import type { Team } from '../../server/types.js';

export type Moment = 'ready' | 'start' | 'resume' | 'overtake' | 'boost' | 'repair' | 'lastLap' | 'result' | 'duel' | 'pause' | 'breakChat'
  | RaceIncident['kind'] | 'boostAnalysis' | 'resultAnalysis';
export type VoiceRole = 'direct' | 'analyse';
export type Delivery = 'calm' | 'live' | 'strong';
export type Cue = { kind: Moment; at: number; team?: Team; winner?: Team | 'draw' | null; solo?: boolean; laps?: number; timed?: boolean };
export type Line = { text: string; role: VoiceRole; delivery: Delivery };
export const radioPreview: readonly Line[] = [
  { role: 'direct', delivery: 'strong', text: 'Contact établi. Bip à l’antenne !' },
  { role: 'analyse', delivery: 'calm', text: 'Clac au micro. Signal reçu.' },
];
type Editorial = { role: VoiceRole; delivery: Delivery; priority: number; ttl: number; cooldown: number; lines: readonly string[] };

export const editorial: Record<Moment, Editorial> = {
  ready: { role: 'analyse', delivery: 'calm', priority: 1, ttl: 2600, cooldown: 8000, lines: [
    'Tout est en place. Le premier virage va vite arriver.', 'Les voitures sont sur la grille. On attend les feux.',
  ] },
  start: { role: 'direct', delivery: 'strong', priority: 5, ttl: 1600, cooldown: 0, lines: [
    'C’est parti !', 'Feux verts ! La course est lancée.', 'Et le départ est donné !',
  ] },
  resume: { role: 'direct', delivery: 'live', priority: 2, ttl: 2200, cooldown: 4500, lines: [
    'On reprend la course.', 'La piste est à nouveau ouverte.',
  ] },
  pause: { role: 'direct', delivery: 'calm', priority: 2, ttl: 3600, cooldown: 4800, lines: [
    'Pause en piste. Même nos micros avaient besoin de souffler.', 'On suspend la course. Clac, garde les yeux sur le circuit.',
  ] },
  breakChat: { role: 'analyse', delivery: 'calm', priority: 1, ttl: 3500, cooldown: 12000, lines: [
    'On peut profiter de la pause pour repérer le prochain virage. Et pour redresser le micro de Bip.',
    'À la reprise, regarde la sortie du virage. Bip, tu peux arrêter de chronométrer la pause.',
  ] },
  overtake: { role: 'direct', delivery: 'strong', priority: 4, ttl: 2600, cooldown: 7000, lines: [
    'Et {équipe} passe devant !', 'Le duel bascule. {équipe} prend la tête !', '{équipe} vire en tête, cette fois !',
  ] },
  boost: { role: 'direct', delivery: 'live', priority: 2, ttl: 2300, cooldown: 7000, lines: [
    'Oh, la relance de {équipe} !', '{équipe} accélère d’un coup.', 'Ça repart fort pour {équipe} !',
  ] },
  repair: { role: 'direct', delivery: 'live', priority: 3, ttl: 2800, cooldown: 8000, lines: [
    '{équipe} revient en piste !', 'La voiture {équipe} est réparée. Elle repart.', 'C’est reparti pour {équipe}.',
  ] },
  lastLap: { role: 'analyse', delivery: 'live', priority: 3, ttl: 4000, cooldown: 9500, lines: [
    '{équipe} entame son dernier tour. Encore quelques virages avant le drapeau.', 'Voilà le dernier tour pour {équipe}. Chaque virage compte maintenant.',
  ] },
  result: { role: 'direct', delivery: 'strong', priority: 6, ttl: 9500, cooldown: 0, lines: [
    'Et c’est {équipe} qui remporte la course !', 'Course terminée. Victoire de {équipe} !',
  ] },
  resultAnalysis: { role: 'analyse', delivery: 'calm', priority: 2, ttl: 9300, cooldown: 0, lines: [
    'La course est bouclée. Bip, tu peux rendre le drapeau.', 'On ferme le classement. Range le micro avant le prochain départ, Bip.',
  ] },
  duel: { role: 'analyse', delivery: 'calm', priority: 1, ttl: 2800, cooldown: 14500, lines: [
    'Les deux voitures se tiennent. Une bonne sortie de virage peut faire la différence.',
    'Elles sont encore au contact. C’est le moment de soigner la trajectoire.',
  ] },
  fall: { role: 'direct', delivery: 'strong', priority: 4, ttl: 2700, cooldown: 6500, lines: [
    'Oh, {équipe} sort de la piste !', 'Attention, la voiture {équipe} est sortie !', 'Ça se complique pour {équipe}, hors de la piste !',
  ] },
  wall: { role: 'direct', delivery: 'live', priority: 2, ttl: 2200, cooldown: 8500, lines: [
    '{équipe} heurte le mur.', 'Le mur coupe l’élan de {équipe}.',
  ] },
  electric: { role: 'direct', delivery: 'live', priority: 2, ttl: 2200, cooldown: 8500, lines: [
    '{équipe} traverse l’arc électrique !', 'L’arc rattrape la voiture {équipe}.',
  ] },
  stone: { role: 'direct', delivery: 'strong', priority: 3, ttl: 2500, cooldown: 8000, lines: [
    'La pierre touche {équipe} !', 'Touché ! Le tir atteint la voiture {équipe}.',
  ] },
  boostAnalysis: { role: 'analyse', delivery: 'calm', priority: 1, ttl: 2200, cooldown: 14500, lines: [
    'Avec cet élan, le prochain freinage compte encore plus.', 'Le turbo donne de l’élan. Reste à trouver la sortie du virage.',
  ] },
};

/** Forme une réplique à partir d'un fait de course et de la prochaine variation disponible. */
export function writeLine(cue: Cue, variation: number): Line {
  const { role, delivery, lines } = editorial[cue.kind];
  if (cue.kind === 'result' && cue.winner === 'draw') return { role, delivery: 'live', text: 'Le chrono s’arrête. Les deux équipes terminent à égalité !' };
  if (cue.kind === 'result' && cue.solo) return { role, delivery: 'live', text: 'Et voilà, l’essai est terminé !' };
  if (cue.kind === 'result' && !cue.winner) return { role, delivery: 'calm', text: 'La course est terminée.' };
  const team = cue.winner ?? cue.team;
  if (cue.kind === 'resultAnalysis') {
    if (cue.solo) return { role, delivery, text: 'Fin de cet essai. Même le micro de Bip a tenu jusqu’au bout.' };
    if (cue.winner === 'draw') return { role, delivery, text: 'Même progression au classement final. Bip, partage le trophée.' };
    if (cue.timed) return { role, delivery, text: 'C’est la progression au moment où le chrono s’arrête qui fait la différence.' };
    if (cue.laps) {
      return { role, delivery, text: `${team === 'A' ? 'Cyan' : 'Rose'} a bouclé ses tours. Bip, tu peux sortir le drapeau.` };
    }
  }
  return { role, delivery, text: lines[variation % lines.length].replace('{équipe}', team === 'A' ? 'Cyan' : 'Rose') };
}
