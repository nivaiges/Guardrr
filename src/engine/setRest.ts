/**
 * Rest between toss sets: "20 tosses, a minute's break, the next 20".
 *
 * A toss set (tossSet.ts) stops practice on its own after so many tosses.
 * With a rest chosen, the practice page then counts the break down ("Next set
 * in 0:42") and starts the next set by itself when it runs out, with the usual
 * count-in, so a performer getting water or resetting the flag doesn't have to
 * walk back to the phone. Ten seconds before the end the voice says "next
 * set", so the performer can pick the flag up and get set without watching
 * the screen. Start begins the next set early; "Stay stopped" ends the
 * countdown.
 *
 * The countdown runs on the wall clock (an absolute end time), not on a count
 * of ticks, so a late UI timer never makes the break longer.
 *
 * Pure, no React.
 */

import { spokenDuration } from './accessibility';
import { CallLanguage, DEFAULT_CALL_LANGUAGE } from './callWords';
import { StatsSummary, formatDuration } from './stats';

/** Seconds of rest to choose from; 0 = no rest timer (Start begins the next set). */
export const SET_REST_OPTIONS: readonly number[] = [0, 30, 60, 90, 120];

export const DEFAULT_SET_REST = 0;

/** Seconds before the next set at which the voice says "next set". */
export const REST_HEADS_UP_SECONDS = 10;

/** The saved rest; anything missing or not an option is "no rest timer". Never throws. */
export function parseStoredSetRest(raw: unknown): number {
  return typeof raw === 'number' && SET_REST_OPTIONS.includes(raw) ? raw : DEFAULT_SET_REST;
}

/** Chip text: "Off", "0:30", "1:00", "1:30", "2:00". */
export function setRestLabel(seconds: number): string {
  return seconds <= 0 ? 'Off' : formatDuration(seconds * 1000);
}

/** Screen-reader label of each chip. */
export function setRestAccessibilityLabel(seconds: number): string {
  return seconds <= 0
    ? 'No rest timer, Start begins the next set'
    : `${spokenDuration(seconds * 1000)} rest, then the next set starts by itself`;
}

/** The note under the setting. */
export function setRestNote(restSeconds: number): string {
  if (restSeconds <= 0) return 'After a set, Start begins the next one.';
  return (
    `After a set, a ${setRestLabel(restSeconds)} break, then the next set starts by itself ` +
    `(with the count-in). The voice says “next set” ${REST_HEADS_UP_SECONDS} seconds before.`
  );
}

/**
 * When the break ends, or null without one. Only a set that ran to its end
 * starts a rest: a set stopped early (Stop, the streak goal, leaving the
 * screen) waits for Start.
 */
export function restEndsAt(setDoneAtMs: number, restSeconds: number): number | null {
  return restSeconds > 0 ? setDoneAtMs + restSeconds * 1000 : null;
}

/** Whole seconds left in the break (rounded up, so "0:01" shows until the end). Never negative. */
export function restSecondsLeft(endsAtMs: number, nowMs: number): number {
  const left = endsAtMs - nowMs;
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

/** True once the break is over: time to start the next set. */
export function restOver(endsAtMs: number, nowMs: number): boolean {
  return nowMs >= endsAtMs;
}

/**
 * True when the heads-up should be said between two looks at the clock:
 * the time left crossed REST_HEADS_UP_SECONDS (once per break), as long as
 * the break was longer than that to begin with.
 */
export function restHeadsUpDue(
  previousSecondsLeft: number,
  secondsLeft: number,
  restSeconds: number,
): boolean {
  return (
    restSeconds > REST_HEADS_UP_SECONDS &&
    previousSecondsLeft > REST_HEADS_UP_SECONDS &&
    secondsLeft <= REST_HEADS_UP_SECONDS &&
    secondsLeft > 0
  );
}

/**
 * " at 145 BPM" when the round builds up to tempo (tempoBuild.ts) and the
 * next set plays at `nextBpm`; nothing otherwise.
 */
const atTempo = (nextBpm?: number) =>
  nextBpm !== undefined && nextBpm > 0 ? ` at ${Math.round(nextBpm)} BPM` : '';

/**
 * The countdown on the practice page: "Next set in 0:42", or "Next set in
 * 0:42 at 145 BPM" when the round builds up to tempo.
 */
export function restCountdownLabel(secondsLeft: number, nextBpm?: number): string {
  return `Next set in ${formatDuration(secondsLeft * 1000)}${atTempo(nextBpm)}`;
}

/** The same for screen readers: "Next set in 42 seconds (at 145 BPM)". */
export function restCountdownSpoken(secondsLeft: number, nextBpm?: number): string {
  return `Next set in ${spokenDuration(secondsLeft * 1000)}${atTempo(nextBpm)}`;
}

/**
 * The note on the practice page after a set, while the break counts down.
 * In a round of sets (setRounds.ts) it starts with which one: "Set 1 of 3 done",
 * and, building up to tempo, ends with the next set's: "Next set in 0:42 at 145 BPM."
 */
export function setRestingNote(
  summary: Pick<StatsSummary, 'tosses' | 'catches' | 'duration'>,
  secondsLeft: number,
  setOfRound: string | null = null,
  nextBpm?: number,
): string {
  const tosses = `${summary.tosses} ${summary.tosses === 1 ? 'toss' : 'tosses'}`;
  return (
    `${setOfRound ?? 'Set'} done: ${tosses}, ${summary.catches} caught (${summary.duration}), saved in History. ` +
    `${restCountdownLabel(secondsLeft, nextBpm)}.`
  );
}

const NEXT_SET: Readonly<Record<CallLanguage, string>> = {
  en: 'next set',
  es: 'siguiente serie',
  fr: 'série suivante',
  de: 'nächster Satz',
  nl: 'volgende set',
  it: 'prossima serie',
  pt: 'próxima série',
};

/**
 * What the voice says shortly before the next set, in the calls' language:
 * "next set", or "next set, 145" when the round builds up to tempo, so the
 * performer hears the step coming (the number is read in the voice's language).
 */
export function restHeadsUpSpeechText(
  language: CallLanguage = DEFAULT_CALL_LANGUAGE,
  nextBpm?: number,
): string {
  const words = NEXT_SET[language];
  return nextBpm !== undefined && nextBpm > 0 ? `${words}, ${Math.round(nextBpm)}` : words;
}
