/**
 * Toss sets: "20 tosses, then stop".
 *
 * Besides catches in a row (streakGoal.ts), the other common way to run a
 * toss drill is by reps: a set of so many tosses, a water break, the next set.
 * With a set length chosen, practice stops on its own after the last toss of
 * the set has had its phrase: the performer releases, catches and marks time
 * to the end of the phrase as always, and the metronome stops where the next
 * release would have been. The call for a toss past the set is never spoken.
 *
 * Releases are counted per run (a run is Start, Resume or "start now"): the
 * phrase number of a cue is the toss number within its run, so the session
 * is told how many releases the run has left.
 *
 * Pure, no React.
 */

import { TossSettings } from './announce';
import { CallLanguage, DEFAULT_CALL_LANGUAGE } from './callWords';
import { effectiveCountIn } from './countIn';
import { PracticeCue } from './practice';
import { StatsSummary, formatDuration } from './stats';
import { msPerCount } from './timing';

/** Tosses in a set to choose from; 0 = no set (practice runs until Stop). */
export const TOSS_SET_OPTIONS: readonly number[] = [0, 10, 20, 30, 50];

export const DEFAULT_TOSS_SET = 0;

/** The saved set length; anything missing or not an option is "no set". Never throws. */
export function parseStoredTossSet(raw: unknown): number {
  return typeof raw === 'number' && TOSS_SET_OPTIONS.includes(raw) ? raw : DEFAULT_TOSS_SET;
}

/** Chip text. */
export function tossSetLabel(tosses: number): string {
  return tosses === 0 ? 'Off' : String(tosses);
}

/** Screen-reader label of each chip. */
export function tossSetAccessibilityLabel(tosses: number): string {
  return tosses === 0 ? 'No set, practice until Stop' : `${tosses} tosses, then stop`;
}

/**
 * Releases left for a run that starts after `tossesSoFar` tosses of the
 * session, or null without a set. Never negative.
 */
export function setReleasesLeft(setTosses: number, tossesSoFar: number): number | null {
  if (setTosses <= 0) return null;
  return Math.max(0, setTosses - tossesSoFar);
}

/**
 * A cue as it should play within the set, or "end" where the run is over.
 *
 * - The downbeat of a phrase past the set (its release) is the end: nothing
 *   plays on it.
 * - The call for a phrase past the set isn't spoken (no words, no call
 *   buzz), and isn't shown as the next call.
 *
 * `releasesLeft` null (no set) returns the cue unchanged.
 */
export function cueWithinSet(cue: PracticeCue, releasesLeft: number | null): PracticeCue | 'end' {
  if (releasesLeft === null) return cue;
  if (cue.phrase > releasesLeft) return 'end';
  const pastSet = cue.announcedPhrase !== null && cue.announcedPhrase > releasesLeft;
  const hideNext = cue.nextCall !== null && cue.phrase + 1 > releasesLeft;
  if (!pastSet && !hideNext) return cue;
  return {
    ...cue,
    speak: pastSet ? null : cue.speak,
    announcedPhrase: pastSet ? null : cue.announcedPhrase,
    haptic: pastSet && cue.haptic === 'call' ? null : cue.haptic,
    nextCall: hideNext ? null : cue.nextCall,
  };
}

export interface SetProgress {
  /** Tosses released so far, never more than the set. */
  toss: number;
  target: number;
  done: boolean;
}

/** Where the session stands in its set, or null without one. */
export function setProgress(tosses: number, setTosses: number): SetProgress | null {
  if (setTosses <= 0) return null;
  const toss = Math.min(Math.max(0, tosses), setTosses);
  return { toss, target: setTosses, done: toss === setTosses };
}

/** The line on the practice page: "Set: 20 tosses", then "Toss 7 of 20". */
export function setProgressLabel(progress: SetProgress, started: boolean): string {
  if (!started || progress.toss === 0) return `Set: ${progress.target} tosses`;
  return progress.done
    ? `✓ Toss ${progress.target} of ${progress.target}`
    : `Toss ${progress.toss} of ${progress.target}`;
}

/** The same line for screen readers. */
export function setProgressSpoken(progress: SetProgress, started: boolean): string {
  if (!started || progress.toss === 0) return `Set of ${progress.target} tosses`;
  return `Set: toss ${progress.toss} of ${progress.target}`;
}

/** Roughly how long a set takes: the count-in plus one phrase per toss ("2:10"). */
export function setDurationMs(
  setTosses: number,
  settings: TossSettings,
  bpm: number,
  countIn: number,
): number {
  const counts = effectiveCountIn(countIn, settings) + setTosses * settings.phraseLength;
  return counts * msPerCount(bpm);
}

/** The note under the setting: what a set is, and how long this one takes. */
export function tossSetNote(
  setTosses: number,
  settings: TossSettings,
  bpm: number,
  countIn: number,
  stopsAtStreakGoal = false,
): string {
  if (setTosses <= 0) return 'Practice runs until Stop. Pick a set to stop after so many tosses.';
  const about = formatDuration(setDurationMs(setTosses, settings, bpm, countIn));
  const first = stopsAtStreakGoal ? ', or at the streak goal if that comes first' : '';
  return `Stops after the ${ordinal(setTosses)} toss's phrase${first}: about ${about} at ${bpm} BPM.`;
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** The note on the practice page after a set stopped practice. */
export function setDoneNote(
  summary: Pick<StatsSummary, 'tosses' | 'catches' | 'duration'>,
): string {
  const tosses = `${summary.tosses} ${summary.tosses === 1 ? 'toss' : 'tosses'}`;
  return `Set done: ${tosses}, ${summary.catches} caught (${summary.duration}), saved in History. Start begins the next set.`;
}

const DONE: Readonly<Record<CallLanguage, string>> = {
  en: 'done',
  es: 'listo',
  fr: 'terminé',
  de: 'fertig',
  nl: 'klaar',
  it: 'finito',
  pt: 'pronto',
};

/** What the voice says when the set is over, in the calls' language. */
export function setDoneSpeechText(language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  return DONE[language];
}
