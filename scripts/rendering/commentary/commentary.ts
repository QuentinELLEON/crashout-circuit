/** Vérifie le rythme, les faits et les priorités sur une manche rejouable. */
import assert from 'node:assert/strict';
import { createDemoRace } from '../../../client-spectator/commentary/demoRace.js';
import { RaceMoments } from '../../../client-spectator/commentary/RaceMoments.js';
import { CommentaryDirector, type SpokenMoment } from '../../../client-spectator/commentary/CommentaryDirector.js';
import { raceProgress } from '../../../client-spectator/commentary/raceOrder.js';
import { writeLine } from '../../../client-spectator/commentary/commentaryLines.js';
import type { TrackGeometry } from '../../../server/types.js';
import { boothShot } from '../../../client-spectator/booth/broadcastShot.js';
import { FinishSegment } from '../../../client-spectator/booth/FinishSegment.js';
import { hostPose, moodFor, mouthAt, mouthTrack } from '../../../client-spectator/booth/acting.js';
import { wardrobe } from '../../../client-spectator/booth/wardrobe.js';
import { THEMES } from '../../../server/protocol/theme.js';
import { readFileSync } from 'node:fs';
import { radioLines } from './radio/radioLines.js';
import { speechAt, type Clip } from '../../../client-spectator/commentary/radio/clipTiming.js';

const start = 1_000_000;

/** Rejoue l'enchaînement réel du banc d'essai, avec les mêmes règles que dans le navigateur. */
function demoLines(): SpokenMoment[] {
  const demo = createDemoRace(start), director = new CommentaryDirector(), moments = new RaceMoments(), lines: SpokenMoment[] = [];
  for (let delta = 0; delta <= 43_000; delta += 100) {
    const time = start + delta;
    for (const cue of moments.observe(demo.frame(time), time)) director.offer(cue);
    const incident = demo.incident(time), cue = incident && moments.incident(incident);
    if (cue) director.offer(cue, 100);
    const line = director.next(time, false);
    if (line) lines.push(line);
  }
  return lines;
}

const demo = demoLines();
assert.deepEqual(demo.map(line => line.kind), ['ready', 'start', 'boost', 'overtake', 'lastLap', 'stone', 'fall', 'repair', 'result']);
assert.match(demo.find(line => line.kind === 'overtake')!.text, /Rose/);
assert.match(demo.at(-1)!.text, /Cyan/);
assert.ok(demo.find(line => line.kind === 'lastLap')?.role === 'analyse');
assert.ok(demo.every((line, i) => i === 0 || line.at - demo[i - 1].at >= 1700));

/** Simule les arrivées concurrentes et vérifie que la file ne crée pas de commentaires tardifs. */
function checkQueue(): void {
  const director = new CommentaryDirector();
  director.offer({ kind: 'boost', at: start, team: 'A' });
  assert.equal(director.next(start, true), undefined, 'une réaction courante attend la fin de la voix');
  const first = director.next(start, false)!;
  assert.equal(first.kind, 'boost');
  director.offer({ kind: 'boost', at: start + 3100, team: 'A' });
  const analysis = director.next(start + 3100, false);
  assert.equal(analysis?.kind, 'boostAnalysis');
  assert.equal(analysis.role, 'analyse');
  assert.equal(director.next(start + 8000, false), undefined, 'le turbo en double est écarté');
  director.offer({ kind: 'wall', at: start + 8000, team: 'A' });
  assert.equal(director.next(start + 10_400, false), undefined, 'un impact périmé est écarté');
  director.offer({ kind: 'boost', at: start + 11_000, team: 'B' });
  director.offer({ kind: 'result', at: start + 11_020, winner: 'draw' });
  const result = director.next(start + 11_020, true)!;
  assert.equal(result.interrupt, true);
  assert.equal(result.kind, 'result');
  assert.match(result.text, /égalité/);
  assert.equal(director.next(start + 13_000, false), undefined, 'le résultat écarte les actions de la manche');
  assert.notEqual(writeLine({ kind: 'boost', at: start, team: 'A' }, 0).text,
    writeLine({ kind: 'boost', at: start, team: 'A' }, 1).text);
}

/** Valide l'absence de rattrapage des paroles à l'arrivée, à la pause et en scénario guidé. */
function checkRestarts(): void {
  const game = createDemoRace(start), moments = new RaceMoments(), image = game.frame(start + 10_200);
  assert.deepEqual(moments.observe(image, start + 10_200), [], 'un turbo déjà actif ne se rejoue pas');
  assert.deepEqual(moments.observe(game.frame(start + 10_000), start + 10_000), []);
  assert.deepEqual(moments.observe({ ...image, phase: 'PAUSED' }, start + 10_300), []);
  assert.equal(moments.incident({ kind: 'fall', team: 'A', x: 0, y: 0, t: start + 10_350 }), undefined);
  const resumed = { ...image, sessionStartAt: image.sessionStartAt + 500 };
  assert.deepEqual(moments.observe(resumed, start + 10_800).map(cue => cue.kind), ['resume']);
  const guided = { ...image, scenarioBanner: { id: 'demo', title: 'Apprendre le boost',
    mode: 'demo' as const, step: 1, total: 3, stepTitle: 'Relance', finished: false } };
  assert.deepEqual(moments.observe(guided, start + 11_000), []);
  assert.equal(moments.incident({ kind: 'fall', team: 'A', x: 0, y: 0, t: start + 11_010 }), undefined);
  moments.reset();
  assert.deepEqual(moments.observe(game.frame(start + 42_000), start + 42_000), [], 'pas de résultat ancien à la reconnexion');
}

/** Les deux passages au même croisement restent associés à des secteurs différents. */
function checkCrossing(): void {
  const frame = createDemoRace(start).frame(start);
  const centerline = [{ x: -40, y: -40 }, { x: 40, y: 40 }, { x: 40, y: -40 }, { x: -40, y: 40 }];
  const track: TrackGeometry = { ...frame.track!, centerline, featureIndices: {
    start: 0, starts: [0, 0], pickups: [], checkpoints: [0, 1, 2, 3],
  } };
  const car = { ...frame.cars.A, pos: { x: 0, y: 0 } };
  assert.equal(raceProgress({ ...car, checkpointIndex: 1 }, track), .5);
  assert.equal(raceProgress({ ...car, checkpointIndex: 3 }, track), 2.5);
  assert.equal(raceProgress({ ...car, checkpointIndex: undefined }, track), undefined);
}

checkQueue();
checkRestarts();
checkCrossing();
/** Vérifie la priorité du direct, les six tenues et l'articulation des marionnettes. */
function checkBooth(): void {
  const game = createDemoRace(start);
  const ready = game.frame(start), countdown = game.frame(start + 3000), race = game.frame(start + 7000);
  assert.equal(boothShot('auto', ready, start, false, false), 'full');
  assert.equal(boothShot('full', countdown, start + 3000, true, false), 'hidden');
  assert.equal(boothShot('auto', race, start + 7000, true, false), 'corner');
  assert.equal(boothShot('auto', race, start + 7000, false, false), 'hidden');
  assert.equal(boothShot('corner', race, start + 7000, false, false), 'corner');
  assert.equal(boothShot('full', race, start + 7000, true, true), 'hidden', 'le replay reste prioritaire');
  assert.equal(boothShot('auto', { ...race, phase: 'PAUSED' }, start + 7000, false, false), 'full');
  assert.equal(boothShot('off', ready, start, true, false), 'hidden');
  assert.deepEqual(Object.keys(wardrobe).sort(), THEMES.map(theme => theme.id).sort());
  const phrase = mouthTrack('A. O', 1);
  assert.ok(mouthAt(phrase, 50).open > .9);
  assert.equal(mouthAt(phrase, 125).open, 0);
  assert.equal(mouthAt(phrase, 50, { index: 3, elapsed: 0 }).round, 1);
  const reaction = { role: 'direct' as const, mood: moodFor('fall'), age: 130, mouth: { open: .9, round: 1 } };
  const bip = hostPose('direct', 470, false, reaction), clac = hostPose('analyse', 470, false, reaction);
  assert.ok(bip.hop > clac.hop);
  assert.ok(clac.gaze < 0 && clac.mouth.open === 0);
  assert.equal(hostPose('direct', 470, true, reaction).hop, 0);
}
checkBooth();

/** Déroule le résultat depuis l'image officielle jusqu'à la deuxième intervention. */
function checkFinish(): void {
  const result = createDemoRace(start).frame(start + 42_000), at = start + 42_000;
  const finish = new FinishSegment(), director = new CommentaryDirector();
  finish.begin(at);
  assert.equal(boothShot('auto', result, at, false, false, finish.wantsBooth(at + 1200, false)), 'hidden');
  assert.equal(boothShot('auto', result, at, false, false, finish.wantsBooth(at + 1400, false)), 'full');
  const onAir = at + 1700;
  const [fact, analysis] = finish.take(result, onAir);
  assert.equal(fact.at, onAir);
  assert.deepEqual(finish.take(result, onAir + 100), []);
  director.offer(fact);
  director.offer(analysis, 1600);
  assert.match(director.next(onAir, false)!.text, /Cyan/);
  assert.equal(director.next(onAir + 2000, true), undefined);
  const response = director.next(onAir + 4500, false)!;
  assert.equal(response.role, 'analyse');
  assert.match(response.text, /tours?/);
  assert.equal(finish.wantsBooth(onAir + 8500, true), true);
  assert.equal(finish.wantsBooth(onAir + 14500, true), false);
  assert.equal(finish.wantsBooth(onAir + 14700, false), false);
  finish.reset();
  finish.begin(at);
  const earlyCar = { ...result.cars.A, lap: 0 };
  const [draw, context] = finish.take({ ...result, winner: 'draw', raceDeadline: at, cars: { ...result.cars, A: earlyCar } }, onAir);
  assert.match(writeLine(draw, 0).text, /égalité/);
  assert.match(writeLine(context, 0).text, /classement final/);
}
checkFinish();

/** Vérifie que chaque phrase du direct a son propre son et ouvre la bouche après le bip. */
function checkRadio(): void {
  const asset = new URL('../../../client-spectator/commentary/radio/', import.meta.url);
  const { frameMs, clips } = JSON.parse(readFileSync(new URL('cabine-radio.json', asset), 'utf8')) as {
    frameMs: number; clips: Record<string, Clip>;
  };
  const bytes = readFileSync(new URL('cabine-radio.bin', asset));
  assert.deepEqual(Object.keys(clips).sort(), radioLines().map(line => line.role + ':' + line.text).sort());
  let end = 0;
  for (const clip of Object.values(clips)) {
    const [offset, length, lead, duration, envelope] = clip;
    assert.equal(offset, end);
    assert.equal(bytes[offset], 0xff, 'chaque extrait commence par une trame MP3');
    assert.ok(Math.abs(envelope.length - Math.ceil(duration / frameMs)) <= 1);
    assert.equal(speechAt(clip, lead - 1, frameMs).openness, 0);
    assert.equal(speechAt(clip, lead + duration, frameMs).openness, 0);
    assert.ok([...envelope].some(level => parseInt(level, 16) > 10));
    assert.equal(speechAt(clip, lead + duration / 2, frameMs).fraction, .5);
    end += length;
  }
  assert.equal(bytes.length, end);
}
checkRadio();
console.log('✓ Commentaire : conduite du direct, arrivée et prises radio avec enveloppe de parole');
