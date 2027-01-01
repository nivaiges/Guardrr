/**
 * Number of sets: "3 × 20 with a minute between, then stop".
 *
 * A toss set (tossSet.ts) stops after so many tosses, and a rest between sets
 * (setRest.ts) starts the next set by itself. With a number of sets chosen on
 * top, the sets in a row make one round: after the last one there's no rest,
 * the voice says "all sets done" and the practice page adds the round up.
 *
 * A round goes on through the sets that ran to their end and the breaks
 * between them (Start during a break begins the next set of the same round).
 * Anything that ends a break early or stops a set early (Stay stopped, Stop,
 * leaving the screen) ends the round: the next Start begins set 1. Resume
 * after leaving the screen mid-set keeps the round.
 *
 * Only offered with a set and a rest: without a rest, the performer starts
 * each set by hand and can stop when they like.
 *
 * Pure, no React.
 */

import { spokenDuration } from './accessibility';
import { CallLanguage, DEFAULT_CALL_LANGUAGE } from './callWords';
import { setRestLabel } from './setRest';
import { StatsSummary, formatDuration } from './stats';

/** Sets in a round to choose from; 0 = no end (sets keep coming until Stop or Stay stopped). */
export const SET_COUNT_OPTIONS: readonly number[] = [0, 2, 3, 4, 5];

export const DEFAULT_SET_COUNT = 0;

/** The saved number of sets; anything missing or not an option is "no end". Never throws. */
export function parseStoredSetCount(raw: unknown): number {
  return typeof raw === 'number' && SET_COUNT_OPTIONS.includes(raw) ? raw : DEFAULT_SET_COUNT;
}

/** Chip text: "No end", "2" … "5". */
export function setCountLabel(sets: number): string {
  return sets <= 0 ? 'No end' : String(sets);
}

/** Screen-reader label of each chip. */
export function setCountAccessibilityLabel(sets: number): string {
  return sets <= 0 ? 'No end, sets keep coming until Stop' : `${sets} sets, then stop`;
}

/** The number of sets that counts: only with a set and a rest; 0 otherwise. */
export function effectiveSetCount(sets: number, setTosses: number, restSeconds: number): number {
  return setTosses > 0 && restSeconds > 0 && sets > 0 ? sets : 0;
}

/**
 * The note under the setting: how long the whole round takes, from the
 * length of one set (setDurationMs) and the rests between them. `setMs` can
 * list each set's length instead, first to last, when the sets differ (a
 * round that builds up to tempo, tempoBuild.ts); a short list repeats its
 * last length.
 */
export function setCountNote(
  sets: number,
  setTosses: number,
  restSeconds: number,
  setMs: number | readonly number[],
): string {
  if (sets <= 0) return 'Sets keep coming until Stop (or Stay stopped during a break).';
  const lengths = typeof setMs === 'number' ? [setMs] : setMs;
  let setsMs = 0;
  for (let i = 0; i < sets; i++) setsMs += lengths[Math.min(i, lengths.length - 1)] ?? 0;
  const allMs = setsMs + (sets - 1) * restSeconds * 1000;
  return (
    `${sets} sets of ${setTosses} with ${setRestLabel(restSeconds)} rests: about ` +
    `${formatDuration(allMs)} in all, then practice stops and says “all sets done”.`
  );
}

/** "Set 2 of 3" on the practice page; null outside a round. */
export function roundSetLabel(setNumber: number, sets: number): string | null {
  return sets > 0 && setNumber > 0 ? `Set ${Math.min(setNumber, sets)} of ${sets}` : null;
}

/** True once the last set of the round is done: no rest, the round is over. */
export function roundOver(setsDone: number, sets: number): boolean {
  return sets > 0 && setsDone >= sets;
}

/** What a round adds up to, set by set. */
export interface RoundTotals {
  sets: number;
  tosses: number;
  catches: number;
  /** Time practicing, without the breaks. */
  durationMs: number;
}

export const EMPTY_ROUND: RoundTotals = { sets: 0, tosses: 0, catches: 0, durationMs: 0 };

/** The round with one more finished set. */
export function addSetToRound(
  round: RoundTotals,
  set: Pick<StatsSummary, 'tosses' | 'catches' | 'durationMs'>,
): RoundTotals {
  return {
    sets: round.sets + 1,
    tosses: round.tosses + set.tosses,
    catches: round.catches + set.catches,
    durationMs: round.durationMs + set.durationMs,
  };
}

/** The note on the practice page after the last set of the round. */
export function roundDoneNote(round: RoundTotals): string {
  const tosses = `${round.tosses} ${round.tosses === 1 ? 'toss' : 'tosses'}`;
  return (
    `All ${round.sets} sets done: ${tosses}, ${round.catches} caught ` +
    `(${formatDuration(round.durationMs)} practicing), saved in History. ` +
    'Start begins a new round.'
  );
}

/** Announced to screen readers when the round is over. */
export function roundDoneAnnouncement(round: RoundTotals): string {
  return (
    `All ${round.sets} sets done. ${round.catches} of ${round.tosses} caught in ` +
    `${spokenDuration(round.durationMs)}.`
  );
}

const ALL_SETS_DONE: Readonly<Record<CallLanguage, string>> = {
  en: 'all sets done',
  es: 'series terminadas',
  fr: 'séries terminées',
  de: 'alle Sätze fertig',
  nl: 'alle sets klaar',
  it: 'serie finite',
  pt: 'séries concluídas',
};

/** What the voice says after the last set, in the calls' language (instead of "done"). */
export function roundDoneSpeechText(language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  return ALL_SETS_DONE[language];
}

/**
 * The round's part of the line on the practice page, or null without a
 * number of sets: "3 sets" before the round, "Set 2 of 3" while practicing,
 * "Next: set 2 of 3" during a break.
 */
export function roundProgressLabel(
  setsDone: number,
  sets: number,
  running: boolean,
): string | null {
  if (sets <= 0) return null;
  const next = Math.min(setsDone + 1, sets);
  if (running) return `Set ${next} of ${sets}`;
  return setsDone > 0 ? `Next: set ${next} of ${sets}` : `${sets} sets`;
}
