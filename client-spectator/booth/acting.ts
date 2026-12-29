/** Joue la parole, le regard et le sursaut à partir de la réplique choisie. */
import type { Moment, VoiceRole } from '../commentary/commentaryLines.js';

export type Mood = 'calm' | 'grin' | 'wow' | 'focus' | 'relief';
export type Mouth = { open: number; round: number };
type Beat = { at: number; duration: number; open: number; round: number };
export type MouthTrack = { beats: Beat[]; offsets: number[]; duration: number };
export type Pose = { hop: number; angle: number; gaze: number; blink: number; mood: Mood; mouth: Mouth };
const silent = { open: 0, round: 0 };

export function moodFor(kind: Moment): Mood {
  if (kind === 'start' || kind === 'result') return 'grin';
  if (kind === 'fall' || kind === 'stone' || kind === 'overtake' || kind === 'boost') return 'wow';
  if (kind === 'duel' || kind === 'lastLap' || kind === 'wall' || kind === 'electric') return 'focus';
  if (kind === 'repair' || kind === 'resume') return 'relief';
  return 'calm';
}

/** Approxime l'articulation par les lettres et les pauses lorsque la voix ne fournit aucun signal. */
export function mouthTrack(text: string, rate: number): MouthTrack {
  let at = 0;
  const offsets: number[] = [];
  const beats = text.split('').map(char => {
    offsets.push(at);
    const sound = char.normalize('NFD')[0].toLowerCase();
    const vowel = /[aeiouy]/.test(sound), round = /[ou]/.test(sound);
    const closed = /[bmp]/.test(sound), letter = /[a-z]/.test(sound);
    const duration = (vowel ? 100 : letter ? 52 : /[!?.,…]/.test(sound) ? 165 : 62) / rate;
    const beat = { at, duration, open: vowel ? /[ae]/.test(sound) ? 1 : .76 : letter && !closed ? .34 : 0, round: round ? 1 : 0 };
    at += duration;
    return beat;
  });
  return { beats, offsets, duration: at };
}

export function mouthAt(track: MouthTrack, elapsed: number, anchor?: { index: number; elapsed: number }): Mouth {
  const time = anchor ? (track.offsets[anchor.index] ?? 0) + elapsed - anchor.elapsed : elapsed;
  const beat = track.beats.find(item => time >= item.at && time < item.at + item.duration);
  if (!beat?.open) return silent;
  const phase = (time - beat.at) / beat.duration;
  return { open: beat.open * (.24 + .76 * Math.sin(Math.PI * phase)), round: beat.round };
}

/** Le partenaire regarde l'orateur et partage certaines réactions avec un léger retard. */
export function hostPose(role: VoiceRole, clock: number, reduced: boolean,
  active?: { role: VoiceRole; mood: Mood; age: number; mouth: Mouth }): Pose {
  const direction = role === 'direct' ? 1 : -1;
  const speaking = active?.role === role;
  const age = active ? Math.max(0, active.age) : 0;
  const mood = active?.mood ?? 'calm';
  const excited = mood === 'grin' || mood === 'wow';
  const spring = active ? Math.exp(-age / 740) : 0;
  const eyes = speaking ? direction * (age > 2200 ? .44 : .12) : direction * (active ? .93 : .34 + .22 * Math.sin(clock / 1200));
  const hop = active && excited ? Math.abs(Math.sin(age / 127)) * spring * (speaking ? 25 : 11) : 0;
  const blinkCycle = (clock + (role === 'analyse' ? 1270 : 0)) % 4200;
  const blink = !reduced && blinkCycle < 170 ? Math.abs(Math.cos(blinkCycle / 170 * Math.PI)) : 1;
  return {
    hop: reduced ? 0 : hop + Math.sin(clock / 420 + direction) * 1.8,
    angle: reduced ? 0 : direction * ((speaking ? -.045 : .06) + spring * (excited ? -.055 : 0)),
    gaze: reduced ? (speaking ? 0 : direction * .7) : eyes,
    blink,
    mood: speaking ? mood : excited && age < 1150 ? 'wow' : mood === 'focus' ? 'focus' : 'calm',
    mouth: speaking ? reduced ? { open: .42, round: 0 } : active!.mouth : silent,
  };
}
