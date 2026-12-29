/** Énumère les phrases finies du direct pour enregistrer chaque variante Piper une seule fois. */
import { editorial, radioPreview, writeLine, type Line, type Moment } from '../../../../client-spectator/commentary/commentaryLines.js';

export function radioLines(): Line[] {
  const lines = [...radioPreview];
  for (const [kind, { lines: variants }] of Object.entries(editorial) as [Moment, typeof editorial[Moment]][]) {
    for (let variant = 0; variant < variants.length; variant++) {
      for (const team of ['A', 'B'] as const) {
        lines.push(writeLine({ kind, team, winner: team, at: 0 }, variant));
      }
    }
  }
  for (const kind of ['result', 'resultAnalysis'] as const) {
    lines.push(writeLine({ kind, at: 0, winner: 'draw' }, 0));
    lines.push(writeLine({ kind, at: 0, solo: true, winner: 'A' }, 0));
    lines.push(writeLine({ kind, at: 0, winner: null }, 0));
  }
  lines.push(writeLine({ kind: 'resultAnalysis', at: 0, winner: 'A', timed: true }, 0));
  for (const winner of ['A', 'B'] as const) lines.push(writeLine({ kind: 'resultAnalysis', at: 0, winner, laps: 3 }, 0));
  return [...new Map(lines.map(line => [line.role + ':' + line.text, line])).values()];
}

if (process.argv.includes('--export')) process.stdout.write(JSON.stringify(radioLines()));
