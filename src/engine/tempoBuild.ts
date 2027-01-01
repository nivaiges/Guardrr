/**
 * Building up to tempo across a round: "4 sets, 5 BPM faster each, the last
 * one at show tempo".
 *
 * Learning a toss at a new tempo (a quad at 155) is usually done the way a
 * speed trainer on a metronome does it: start a little slower, then step the
 * tempo up rep block by rep block until it's at tempo. A round of sets
 * (setRounds.ts) already has the blocks, so the step goes between sets: with
 * a step chosen, each set of the round is that much faster than the one
 * before, and the LAST set is at the saved tempo. 4 sets at 155 BPM with a
 * step of 5 play at 140, 145, 150 and 155.
 *
 * Ending on the saved tempo (rather than starting there) means the tempo
 * setting never moves by itself: after the round it still says 155, and a
 * preset's tempo is the tempo the drill is aimed at. Each set's tempo is the
 * one History records for it, like any other tempo.
 *
 * Only offered in a round (a set, a rest and a number of sets): without an
 * end there's no "last set" to land on, and without a rest each set is
 * started by hand, where the tempo stepper does the same job.
 *
 * Pure, no React.
 */

import { MIN_BPM } from './timing';

/** BPM faster each set; 0 = every set at the same tempo. */
export const TEMPO_BUILD_OPTIONS: readonly number[] = [0, 3, 5, 10];

export const DEFAULT_TEMPO_BUILD = 0;

/** The saved step; anything missing or not an option is "off". Never throws. */
export function parseStoredTempoBuild(raw: unknown): number {
  return typeof raw === 'number' && TEMPO_BUILD_OPTIONS.includes(raw) ? raw : DEFAULT_TEMPO_BUILD;
}

/** Chip text: "Off", "+3", "+5", "+10". */
export function tempoBuildLabel(step: number): string {
  return step <= 0 ? 'Off' : `+${step}`;
}

/** Screen-reader label of each chip. */
export function tempoBuildAccessibilityLabel(step: number): string {
  return step <= 0
    ? 'Off, every set at the same tempo'
    : `${step} BPM faster each set, the last set at your tempo`;
}

/** The step that counts: only in a round (effectiveSetCount above 0); 0 otherwise. */
export function effectiveTempoBuild(step: number, roundSets: number): number {
  return roundSets > 0 && step > 0 ? step : 0;
}

/**
 * The tempo of set `setNumber` (1-based) of a round of `sets`, building up by
 * `step` to `bpm` on the last set. Never below MIN_BPM; a set number outside
 * the round is treated as its first or last set. Without a round or a step,
 * it's `bpm`.
 */
export function setTempo(bpm: number, step: number, setNumber: number, sets: number): number {
  if (sets <= 0 || step <= 0) return bpm;
  const n = Math.min(Math.max(1, Math.floor(setNumber)), sets);
  return Math.max(MIN_BPM, bpm - step * (sets - n));
}

/** Every set's tempo in a round, first to last: [140, 145, 150, 155]. */
export function roundTempos(bpm: number, step: number, sets: number): number[] {
  if (sets <= 0) return [];
  return Array.from({ length: sets }, (_, i) => setTempo(bpm, step, i + 1, sets));
}

/** "140, 145, 150 and 155". */
function listTempos(tempos: readonly number[]): string {
  if (tempos.length <= 1) return tempos.join('');
  return `${tempos.slice(0, -1).join(', ')} and ${tempos[tempos.length - 1]}`;
}

/**
 * The note under the setting: which tempo each set plays at. Says so when the
 * slowest sets would fall below the slowest tempo the metronome plays.
 */
export function tempoBuildNote(step: number, bpm: number, sets: number): string {
  if (sets <= 0) return 'Pick a number of sets to build up to your tempo over a round.';
  if (step <= 0) return `Every set at ${bpm} BPM.`;
  const tempos = roundTempos(bpm, step, sets);
  const floored = bpm - step * (sets - 1) < MIN_BPM ? ` (never slower than ${MIN_BPM} BPM)` : '';
  return `Sets at ${listTempos(tempos)} BPM${floored}: the last set is at your tempo.`;
}
