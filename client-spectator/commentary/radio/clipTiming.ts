/** Échantillonne l'ouverture de bouche sur l'horloge du fichier radio. */
import type { Line } from '../commentaryLines.js';

export type Clip = readonly [offset: number, length: number, leadMs: number, speechMs: number, envelope: string];
export type SpeechFrame = { fraction: number; openness: number; age: number };
export type VoiceTiming = { line: Line; sample: () => SpeechFrame };

export function speechAt(clip: Clip, positionMs: number, frameMs: number): SpeechFrame {
  const [, , lead, duration, envelope] = clip, age = positionMs - lead;
  const fraction = Math.max(0, Math.min(1, age / duration));
  if (age < 0 || age >= duration) return { fraction, openness: 0, age };
  const slot = age / frameMs, index = Math.floor(slot);
  const left = parseInt(envelope[index] ?? '0', 16);
  const right = parseInt(envelope[index + 1] ?? '0', 16);
  return { fraction, openness: (left + (right - left) * (slot - index)) / 15, age };
}
