/**
 * Leaving the screen mid-practice.
 *
 * The metronome runs on JS timers, which Android pauses and iOS suspends once
 * the app is in the background (see docs/background-audio.md). Rather than
 * resuming mid-phrase with the time away counted as practice, a session stops
 * when the app goes to the background, and the practice page says why.
 *
 * Framework-free: app states are React Native's AppState strings.
 */

import { StatsSummary } from './stats';

/**
 * True when a running session should stop for this app-state change. Only
 * `background` stops it: iOS's `inactive` (Control Center, a notification
 * banner, the app switcher opening) keeps the app on screen and timers running.
 */
export function shouldStopForAppState(appState: string, running: boolean): boolean {
  return running && appState === 'background';
}

/**
 * How long after leaving the screen Resume is still offered. Past this, coming
 * back is a new practice, not a pause (the warm-up is gone anyway).
 */
export const RESUME_WINDOW_MS = 30 * 60 * 1000;

/**
 * How long after a plain Stop Resume is still offered. Stop is usually meant
 * (the drill is over), so the offer is short: long enough to undo a Stop
 * tapped by mistake (a flag brushing the phone, a tap meant for Drop) or a
 * quick break to fix a grip, without a note hanging around after every Stop.
 */
export const STOP_RESUME_WINDOW_MS = 2 * 60 * 1000;

/**
 * Whether the practice page offers Resume: the session stopped (the app left
 * the screen, or Stop within `windowMs`), had at least one toss (otherwise
 * Start is the same thing), and it's been at most `windowMs` since.
 */
export function canResume(
  stoppedAtMs: number | null,
  nowMs: number,
  tosses: number,
  windowMs: number = RESUME_WINDOW_MS,
): boolean {
  if (stoppedAtMs === null || tosses <= 0) return false;
  const away = nowMs - stoppedAtMs;
  return away >= 0 && away <= windowMs;
}

/** The Resume window for a session stopped by Stop or by leaving the screen. */
export function resumeWindowMs(byStop: boolean): number {
  return byStop ? STOP_RESUME_WINDOW_MS : RESUME_WINDOW_MS;
}

/** "2 minutes", "1 minute", "30 seconds": a window in words. */
function windowText(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60 || seconds % 60 !== 0)
    return `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
  const minutes = seconds / 60;
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

/**
 * The note shown for a short while after a plain Stop with tosses made, e.g.
 * "Stopped after 7 tosses (2:15), saved in History. Resume within 2 minutes
 * keeps counting this session; Start begins a new one." Without a toss there
 * is nothing to resume, and no note.
 */
export function stopResumeNote(
  summary: Pick<StatsSummary, 'tosses' | 'duration'>,
  windowMs: number = STOP_RESUME_WINDOW_MS,
): string | null {
  if (summary.tosses <= 0) return null;
  const tosses = `${summary.tosses} ${summary.tosses === 1 ? 'toss' : 'tosses'}`;
  return `Stopped after ${tosses} (${summary.duration}), saved in History. Resume within ${windowText(windowMs)} keeps counting this session; Start begins a new one.`;
}

/**
 * The note shown on the practice page until the next Start, e.g.
 * "Stopped when Guardrr left the screen, after 7 tosses (2:15). They're saved
 * in History. Tap Start to go again." With `resumable`, the last sentence
 * offers Resume instead: "Resume keeps counting this session; Start begins a
 * new one."
 */
export function interruptedNote(
  summary: Pick<StatsSummary, 'tosses' | 'duration'>,
  resumable = false,
): string {
  const lead = 'Stopped when Guardrr left the screen';
  if (summary.tosses <= 0) return `${lead}. Tap Start to go again.`;
  const again = resumable
    ? 'Resume keeps counting this session; Start begins a new one.'
    : 'Tap Start to go again.';
  const saved = summary.tosses === 1 ? "It's saved in History." : "They're saved in History.";
  const tosses = `${summary.tosses} ${summary.tosses === 1 ? 'toss' : 'tosses'}`;
  return `${lead}, after ${tosses} (${summary.duration}). ${saved} ${again}`;
}
