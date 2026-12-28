/**
 * Streak goals: "10 in a row".
 *
 * A common way to run a toss drill is by catches in a row rather than by
 * time. With a goal set, the practice page counts towards it, the voice says
 * "ten in a row" when it's reached, and practice can stop there.
 *
 * The app doesn't see a drop, the performer marks it, so a goal isn't reached
 * on the catch itself: it waits GOAL_CONFIRM_COUNTS counts for a Drop tap, but
 * never past the end of the phrase (with "stop" on, the metronome has to stop
 * before the next release).
 *
 * Reaching it doesn't use it up: the next goal is the next multiple (10, then
 * 20 in a row), and a drop starts again from 0.
 *
 * Pure, no React.
 */

import { TossSettings, announceCountInPhrase, tossCountsThatFit } from './announce';
import { CallLanguage, DEFAULT_CALL_LANGUAGE, numberWordIn } from './callWords';
import { estimatedSpeechMs } from './callTiming';
import { SessionStats, StatsSummary, catchStreak, streakSpoken } from './stats';
import { msPerCount } from './timing';

/** Catches in a row to choose from; 0 = no goal. */
export const STREAK_GOAL_OPTIONS: readonly number[] = [0, 3, 5, 10, 20];

export interface StreakGoal {
  /** Catches in a row to reach (one of STREAK_GOAL_OPTIONS); 0 = no goal. */
  count: number;
  /** Stop practice when the goal is reached, instead of going on to the next multiple. */
  stop: boolean;
}

export const DEFAULT_STREAK_GOAL: StreakGoal = { count: 0, stop: false };

/** Counts after a catch to wait for a Drop tap before calling the goal reached. */
export const GOAL_CONFIRM_COUNTS = 2;

/** The saved goal; anything missing or invalid falls back to the default. Never throws. */
export function parseStoredStreakGoal(raw: unknown): StreakGoal {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_STREAK_GOAL;
  const { count, stop } = raw as Record<string, unknown>;
  return {
    count:
      typeof count === 'number' && STREAK_GOAL_OPTIONS.includes(count)
        ? count
        : DEFAULT_STREAK_GOAL.count,
    stop: typeof stop === 'boolean' ? stop : DEFAULT_STREAK_GOAL.stop,
  };
}

/** Chip text. */
export function streakGoalLabel(count: number): string {
  return count === 0 ? 'Off' : String(count);
}

/** Screen-reader label of each chip. */
export function streakGoalAccessibilityLabel(count: number): string {
  return count === 0 ? 'No streak goal' : `${count} caught in a row`;
}

export interface GoalProgress {
  streak: number;
  /** The streak being worked towards: the goal, or its next multiple once passed. */
  target: number;
  /** The streak stands exactly on the target. */
  reached: boolean;
}

/** Where the session stands against the goal, or null without one. */
export function goalProgress(stats: SessionStats, count: number): GoalProgress | null {
  if (count <= 0) return null;
  const streak = catchStreak(stats).current;
  const target = Math.max(1, Math.ceil(streak / count)) * count;
  return { streak, target, reached: streak === target };
}

/** The line on the practice page: "Goal: 10 in a row", then "7 of 10 in a row". */
export function goalProgressLabel(progress: GoalProgress, started: boolean): string {
  if (progress.reached) return `✓ ${progress.target} in a row`;
  return started
    ? `${progress.streak} of ${progress.target} in a row`
    : `Goal: ${progress.target} in a row`;
}

/** The same line for screen readers. */
export function goalProgressSpoken(progress: GoalProgress): string {
  return progress.reached
    ? `Streak goal reached: ${progress.target} caught in a row`
    : `Streak goal: ${progress.streak} of ${progress.target} caught in a row`;
}

/**
 * "Show my streak": without a goal, the practice page can still count catches
 * in a row ("7 in a row", "2 in a row · best 9" after a drop). Shown only when
 * asked for; a goal's own line already counts the streak.
 */
export interface StreakLine {
  text: string;
  spoken: string;
}

/** The streak line on the practice page; `started` false = before Start (no session yet). */
export function streakLine(
  streak: { current: number; best: number },
  started: boolean,
): StreakLine {
  if (!started) {
    return { text: 'Streak: 0 in a row', spoken: 'Streak: catches in a row show here' };
  }
  const { current, best } = streak;
  const withBest = best > current;
  return {
    text: withBest ? `${current} in a row · best ${best}` : `${current} in a row`,
    spoken: `Streak: ${streakSpoken({ streak: current, bestStreak: best })}`,
  };
}

/** The note under "Show my streak while practicing". */
export function showStreakNote(on: boolean): string {
  return on
    ? 'The practice page counts catches in a row ("7 in a row · best 12"). A drop you mark starts it over.'
    : 'Only the stats on this page count your streak.';
}

export interface GoalHit {
  /** Catches in a row: the goal or a multiple of it. */
  streak: number;
  /** Session toss number of the catch that reached it. */
  toss: number;
}

/**
 * The goal just reached, or null. Ask after every count. `lastToss` is the
 * toss of the previous hit (0 = none yet), so a goal is reached once even
 * though the streak stays on it until the next catch, or after Drop and Undo.
 */
export function goalReached(
  stats: SessionStats,
  countInPhrase: number,
  phraseLength: number,
  goalCount: number,
  lastToss: number,
): GoalHit | null {
  const latest = stats.recent[stats.recent.length - 1];
  if (goalCount <= 0 || !latest?.caught || latest.dropped) return null;
  if (stats.tosses === lastToss) return null;
  const streak = catchStreak(stats).current;
  if (streak === 0 || streak % goalCount !== 0) return null;
  const waited = stats.countsPlayed - (latest.caughtAtCount ?? stats.countsPlayed);
  if (waited < GOAL_CONFIRM_COUNTS && countInPhrase < phraseLength) return null;
  return { streak, toss: stats.tosses };
}

const IN_A_ROW: Readonly<Record<CallLanguage, (n: string) => string>> = {
  en: (n) => `${n} in a row`,
  es: (n) => `${n} sin fallar`,
  fr: (n) => `${n} d'affilée`,
  de: (n) => `${n} in Folge`,
  nl: (n) => `${n} op rij`,
  it: (n) => `${n} di fila`,
  pt: (n) => `${n} sem falhar`,
};

/** Number words go up to 64; a longer streak is left to the voice ("80 in a row"). */
const MAX_NUMBER_WORD = 64;

/** What the voice says when the goal is reached: "ten in a row", in the calls' language. */
export function goalSpeechText(
  streak: number,
  language: CallLanguage = DEFAULT_CALL_LANGUAGE,
): string {
  const n = streak <= MAX_NUMBER_WORD ? numberWordIn(streak, language) : String(streak);
  return IN_A_ROW[language](n);
}

/**
 * Whether there's time to say the goal from this count before the next call.
 * False from the call on: the voice would cut the call off, or talk over the
 * prep and the release.
 */
export function goalSpeechFits(
  streak: number,
  countInPhrase: number,
  settings: TossSettings,
  bpm: number,
  rate: number,
  language: CallLanguage = DEFAULT_CALL_LANGUAGE,
): boolean {
  const callCount = announceCountInPhrase(settings.phraseLength, settings.leadCounts);
  // Digits have no vowels to count: estimate a long number as the longest word there is.
  const text = goalSpeechText(Math.min(streak, MAX_NUMBER_WORD), language);
  return (
    (callCount - countInPhrase) * msPerCount(bpm) >= estimatedSpeechMs(text, rate, language) &&
    countInPhrase < callCount
  );
}

/**
 * The note under the goal setting: what will happen, including when the drill
 * leaves the voice no room to say it (only matters when practice goes on).
 */
export function streakGoalNote(
  goal: StreakGoal,
  settings: TossSettings,
  bpm: number,
  rate: number,
  language: CallLanguage = DEFAULT_CALL_LANGUAGE,
): string {
  if (goal.count === 0) return 'Count towards catches in a row. A drop you mark starts over.';
  const said = `“${goalSpeechText(goal.count, language)}”`;
  if (goal.stop) {
    return `Stops at ${goal.count} in a row and says ${said}. Mark drops as they happen: they start the streak over.`;
  }
  const calls = tossCountsThatFit(settings.allowedTossCounts, settings.phraseLength);
  const fits = calls.filter((call) =>
    goalSpeechFits(
      goal.count,
      Math.min(Math.floor(call) + GOAL_CONFIRM_COUNTS, settings.phraseLength),
      settings,
      bpm,
      rate,
      language,
    ),
  ).length;
  const next = `then counts on to ${goal.count * 2}`;
  if (fits === 0) {
    return `Shows ${goal.count} in a row on screen, ${next}. There's no room to say it between the catch and the next call.`;
  }
  if (fits < calls.length) {
    return `Says ${said}, ${next}. After the longer tosses it only shows on screen: the next call comes too soon.`;
  }
  return `Says ${said} after the catch, ${next}.`;
}

/**
 * The note on the practice page after the goal stopped practice. `streakNow`
 * is the streak after any late Drop: the goal no longer stands if it fell.
 */
export function goalStoppedNote(
  reached: number,
  streakNow: number,
  summary: Pick<StatsSummary, 'tosses' | 'duration'>,
  resumable: boolean,
): string {
  const again = resumable
    ? 'Keep going continues this session; Start begins a new one.'
    : 'Tap Start to go again.';
  if (streakNow < reached) {
    return `Marked as a drop, so ${reached} in a row doesn't count yet. ${again}`;
  }
  const tosses = `${summary.tosses} ${summary.tosses === 1 ? 'toss' : 'tosses'}`;
  return `${reached} in a row! Goal reached after ${tosses} (${summary.duration}), saved in History. ${again}`;
}
