/** Cadence le duo, choisit les faits encore d'actualité et ménage des blancs. */
import { editorial, writeLine, type Cue, type Line, type Moment } from './commentaryLines.js';

type Scheduled = { cue: Cue; from: number; until: number };
export type SpokenMoment = Line & { kind: Moment; at: number; interrupt: boolean };
const BUFFER_LIMIT = 4;

export class CommentaryDirector {
  private pending: Scheduled[] = [];
  private spokenAt = new Map<Moment, number>();
  private variations = new Map<Moment, number>();
  private nextAt = -Infinity;

  /** Remet la file en silence. Un nouvel essai peut aussi remettre les variantes à zéro. */
  reset(newSource = false): void {
    this.pending.length = 0;
    this.nextAt = -Infinity;
    if (newSource) {
      this.spokenAt.clear();
      this.variations.clear();
    }
  }

  /** Privilégie un incident récent ou un résultat plutôt qu'une relance de remplissage. */
  offer(cue: Cue, delay = 0): void {
    const rule = editorial[cue.kind], previous = this.spokenAt.get(cue.kind) ?? -Infinity;
    if (cue.at - previous < rule.cooldown) return;
    if (cue.kind === 'result' || cue.kind === 'start') this.pending.length = 0;
    const from = cue.at + delay;
    this.pending = this.pending.filter(item => item.cue.kind !== cue.kind || item.cue.team !== cue.team);
    this.pending.push({ cue, from, until: from + rule.ttl });
    this.pending.sort((a, b) => editorial[b.cue.kind].priority - editorial[a.cue.kind].priority || a.from - b.from);
    this.pending.length = Math.min(BUFFER_LIMIT, this.pending.length);
  }

  /** Ne laisse le départ et le résultat interrompre qu'en cas de chevauchement. */
  next(now: number, speaking: boolean): SpokenMoment | undefined {
    this.pending = this.pending.filter(item => item.until >= now);
    const item = this.pending.find(item => item.from <= now);
    if (!item) return;
    const { cue } = item, rule = editorial[cue.kind];
    const urgent = cue.kind === 'result' || cue.kind === 'start';
    if (!urgent && (speaking || now < this.nextAt)) return;
    this.pending = this.pending.filter(other => other !== item
      && (other.cue.kind !== cue.kind || rule.cooldown === 0)
      && (rule.priority <= 1 || editorial[other.cue.kind].priority > 1));

    const variant = this.variations.get(cue.kind) ?? 0;
    const line = writeLine(cue, variant);
    this.variations.set(cue.kind, variant + 1);
    this.spokenAt.set(cue.kind, now);
    this.nextAt = now + lineDuration(line);
    if (cue.kind === 'boost' && variant % 2 === 0) this.offer({ kind: 'boostAnalysis', at: now }, this.nextAt - now + 450);
    return { ...line, at: now, kind: cue.kind, interrupt: urgent && speaking };
  }
}

/** Laisse le sous-titre lisible même si l'audio est coupé ou si la voix parle très vite. */
function lineDuration(line: Line): number {
  const words = line.text.trim().split(/\s+/).length;
  return Math.max(1750, Math.min(5400, words * (line.role === 'analyse' ? 350 : 285) + 580));
}
