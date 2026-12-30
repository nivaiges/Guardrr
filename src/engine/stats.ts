/**
 * Session stats: what happened during one practice run.
 *
 * Built by folding the per-tick practice cues (the same cues that drive the
 * click, the voice and the display), so the stats can't disagree with what
 * the performer heard. Immutable and framework-free; the caller supplies the
 * time so tests don't need a clock.
 */

import { CallNameOptions, PracticeCue, displayLabelForCall, statsLabelForCall } from './practice';

/** How many recent tosses the history keeps. */
export const STATS_HISTORY_LIMIT = 50;

export interface TossRecord {
  /** Phrase the toss was released in (1 = first toss). */
  phrase: number;
  call: number;
  /** Marked as dropped by the performer (the "Drop" button). */
  dropped?: boolean;
  /** `countsPlayed` when the toss was released (absent in hand-built records). */
  releasedAtCount?: number;
  /** The toss's catch moment was reached. */
  caught?: boolean;
  /** `countsPlayed` at that moment (a streak goal waits a little for a Drop). */
  caughtAtCount?: number;
}

/**
 * For this many counts after a release, while the new toss is still in the
 * air, Drop marks the toss before it: a drop noticed late (e.g. a 7-count toss
 * in an 8-count phrase, caught one count before the next release) still lands
 * on the right toss, and nobody can tell yet whether the toss just released
 * will be dropped.
 */
export const DROP_GRACE_COUNTS = 2;

export interface SessionStats {
  /** Time of the first cue, or null before anything happened. */
  startedAtMs: number | null;
  /** Time of the latest cue. */
  lastCueAtMs: number | null;
  /** Counts (not "and"s) played, lead-in included. */
  countsPlayed: number;
  /** Tosses released (one per call that reached its count 1). */
  tosses: number;
  /** Tosses whose catch moment was reached. */
  catches: number;
  /** Most recent tosses, oldest first (at most STATS_HISTORY_LIMIT). */
  recent: readonly TossRecord[];
  /** How often each call was released, over the whole session. */
  timesCalled: Readonly<Record<string, number>>;
  /** Tosses the performer marked as dropped. */
  drops: number;
  /** How often each call was dropped, over the whole session. */
  timesDropped: Readonly<Record<string, number>>;
  /**
   * Practice time from before a Resume (see resumeStats), in ms. The time
   * between leaving the screen and Resume isn't counted. Absent = 0.
   */
  earlierMs?: number;
  /**
   * The drills played, oldest first: a new part starts at the first release
   * under a different tempo, phrase length or preset (a live change, Start
   * changes now, or Resume with other settings). Only kept when the caller
   * labels its cues (see recordCue); absent otherwise.
   */
  parts?: readonly StatsPart[];
  /**
   * Session toss numbers (1 = first toss) marked as dropped, ascending: the
   * whole session, unlike `recent`, so catch streaks stay exact in long
   * sessions. Absent = none (or stats built by hand).
   */
  droppedTosses?: readonly number[];
  /**
   * How many times the session was resumed (Resume after Stop or after
   * leaving the screen; not "Start changes now", which never stopped).
   * Absent = 0.
   */
  resumes?: number;
  /**
   * Time spent away between runs (from Stop, or leaving the screen, to
   * Resume), in ms, over all the session's resumes. Not part of the practice
   * time. Absent = unknown or never resumed.
   */
  awayMs?: number;
}

/** What a stretch of practice was played as. */
export interface DrillLabel {
  bpm: number;
  phraseLength: number;
  /** Name of the preset the drill matched, or null for hand-tuned settings. */
  preset: string | null;
}

/** One drill inside a session (see SessionStats.parts). */
export interface StatsPart extends DrillLabel {
  /** Session toss number of the part's first toss (1 = first toss). */
  fromToss: number;
  /** statsDurationMs when the part began (its first release); 0 for the first part. */
  fromMs: number;
  tosses: number;
  drops: number;
  timesCalled: Readonly<Record<string, number>>;
  timesDropped: Readonly<Record<string, number>>;
}

export const sameDrill = (a: DrillLabel, b: DrillLabel): boolean =>
  a.bpm === b.bpm && a.phraseLength === b.phraseLength && a.preset === b.preset;

export const EMPTY_STATS: SessionStats = {
  startedAtMs: null,
  lastCueAtMs: null,
  countsPlayed: 0,
  tosses: 0,
  catches: 0,
  recent: [],
  timesCalled: {},
  drops: 0,
  timesDropped: {},
  earlierMs: 0,
};

/** Time practiced: earlier segments (before a Resume) plus the current one. */
export function statsDurationMs(stats: SessionStats): number {
  const current =
    stats.startedAtMs !== null && stats.lastCueAtMs !== null
      ? Math.max(0, stats.lastCueAtMs - stats.startedAtMs)
      : 0;
  return (stats.earlierMs ?? 0) + current;
}

/**
 * Continue a stopped session's stats in a new run (Resume after leaving the
 * screen): tosses, drops and calls carry on, the time so far is banked in
 * `earlierMs`, and the clock restarts at the next cue so the time away isn't
 * counted. Toss numbers keep counting up ("toss 8" after 7). A Resume is
 * counted in `resumes`; pass `resumed: false` for a restart that never
 * stopped (Start changes now). `awayMs` is the time since the run stopped,
 * added to the session's `awayMs` (only for a real Resume; a negative or
 * unreadable value is ignored, e.g. after the phone's clock was changed).
 */
export function resumeStats(
  stats: SessionStats,
  { resumed = true, awayMs }: { resumed?: boolean; awayMs?: number } = {},
): SessionStats {
  const away =
    resumed && typeof awayMs === 'number' && Number.isFinite(awayMs) && awayMs >= 0
      ? { awayMs: (stats.awayMs ?? 0) + Math.round(awayMs) }
      : {};
  return {
    ...stats,
    earlierMs: statsDurationMs(stats),
    startedAtMs: null,
    lastCueAtMs: null,
    ...(resumed ? { resumes: (stats.resumes ?? 0) + 1 } : {}),
    ...away,
  };
}

/**
 * Time away as a History row reads it: "40 s", "6 min", "1 h 5 min" (minutes
 * rounded from a minute up).
 */
export function formatAway(ms: number): string {
  const seconds = Number.isFinite(ms) && ms > 0 ? Math.round(ms / 1000) : 0;
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

/** The same for screen readers: "40 seconds", "1 minute", "1 hour 5 minutes". */
export function formatAwaySpoken(ms: number): string {
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const seconds = Number.isFinite(ms) && ms > 0 ? Math.round(ms / 1000) : 0;
  if (seconds < 60) return unit(seconds, 'second');
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return unit(m, 'minute');
  return m > 0 ? `${unit(h, 'hour')} ${unit(m, 'minute')}` : unit(h, 'hour');
}

/** Add a released toss to the parts, starting a new part when the drill changed. */
function partsAfterRelease(
  stats: SessionStats,
  drill: DrillLabel,
  call: number,
  toss: number,
  nowMs: number,
): StatsPart[] {
  const parts = stats.parts ?? [];
  const last = parts[parts.length - 1];
  const key = String(call);
  if (last && sameDrill(last, drill)) {
    const timesCalled = { ...last.timesCalled, [key]: (last.timesCalled[key] ?? 0) + 1 };
    return [...parts.slice(0, -1), { ...last, tosses: last.tosses + 1, timesCalled }];
  }
  const elapsed = statsDurationMs({ ...stats, lastCueAtMs: nowMs });
  const part: StatsPart = {
    bpm: drill.bpm,
    phraseLength: drill.phraseLength,
    preset: drill.preset,
    fromToss: toss,
    fromMs: parts.length === 0 ? 0 : elapsed,
    tosses: 1,
    drops: 0,
    timesCalled: { [key]: 1 },
    timesDropped: {},
  };
  return [...parts, part];
}

/**
 * Fold one cue into the stats. Returns the same object when nothing changed.
 * With `drill` (what the tick was played as), each release is also counted
 * in its drill's part (see SessionStats.parts).
 */
export function recordCue(
  stats: SessionStats,
  cue: PracticeCue,
  nowMs: number,
  drill?: DrillLabel,
): SessionStats {
  const onCount = cue.subdivision === 0;
  const released = cue.release && cue.currentCall !== null;
  const caught = cue.catch && cue.currentCall !== null;
  if (!onCount && !released && !caught) return stats;

  let { recent, timesCalled, tosses, parts } = stats;
  const countsPlayed = stats.countsPlayed + (onCount ? 1 : 0);
  if (caught && recent.length > 0) {
    // The catch belongs to the latest toss (a toss is caught before the next release).
    const last = recent[recent.length - 1];
    if (!last.caught)
      recent = [...recent.slice(0, -1), { ...last, caught: true, caughtAtCount: countsPlayed }];
  }
  if (released) {
    const call = cue.currentCall as number;
    tosses += 1;
    recent = [...recent, { phrase: cue.phrase, call, releasedAtCount: countsPlayed }].slice(
      -STATS_HISTORY_LIMIT,
    );
    const key = String(call);
    timesCalled = { ...timesCalled, [key]: (timesCalled[key] ?? 0) + 1 };
    if (drill) parts = partsAfterRelease(stats, drill, call, tosses, nowMs);
  }
  return {
    ...stats,
    startedAtMs: stats.startedAtMs ?? nowMs,
    lastCueAtMs: nowMs,
    countsPlayed,
    tosses,
    catches: stats.catches + (caught ? 1 : 0),
    recent,
    timesCalled,
    ...(parts ? { parts } : {}),
  };
}

export interface DropTarget {
  /** Index into `stats.recent`. */
  index: number;
  /** Toss number in the session (1 = first toss). */
  toss: number;
  call: number;
  dropped: boolean;
  /** True when this is the toss before the latest one (see DROP_GRACE_COUNTS). */
  previous: boolean;
}

/**
 * The toss Drop would mark right now: the latest toss, except during the
 * first DROP_GRACE_COUNTS counts after a release, before that toss is caught,
 * when it's the toss before it. Null before the first toss.
 */
export function dropTarget(stats: SessionStats): DropTarget | null {
  const n = stats.recent.length;
  if (n === 0) return null;
  const latest = stats.recent[n - 1];
  const inGrace =
    n >= 2 &&
    !latest.caught &&
    latest.releasedAtCount !== undefined &&
    stats.countsPlayed - latest.releasedAtCount < DROP_GRACE_COUNTS;
  const index = inGrace ? n - 2 : n - 1;
  const record = stats.recent[index];
  return {
    index,
    toss: stats.tosses - (n - 1 - index),
    call: record.call,
    dropped: record.dropped === true,
    previous: inGrace,
  };
}

/** Whether the latest toss is marked as dropped (false before the first toss). */
export function latestTossDropped(stats: SessionStats): boolean {
  return stats.recent[stats.recent.length - 1]?.dropped === true;
}

function bump(counts: Readonly<Record<string, number>>, call: number, by: number) {
  const key = String(call);
  const next = (counts[key] ?? 0) + by;
  const { [key]: _removed, ...rest } = counts;
  return next > 0 ? { ...rest, [key]: next } : rest;
}

/** Count a drop (or un-drop) in the part the toss was released in. */
function dropInPart(
  parts: readonly StatsPart[],
  toss: number,
  call: number,
  by: number,
): readonly StatsPart[] {
  let i = parts.length - 1;
  while (i > 0 && parts[i].fromToss > toss) i--;
  const part = parts[i];
  if (!part || part.fromToss > toss) return parts;
  const next = [...parts];
  next[i] = { ...part, drops: part.drops + by, timesDropped: bump(part.timesDropped, call, by) };
  return next;
}

/**
 * Mark the drop target (see dropTarget) as dropped, or un-mark it if it
 * already is (so a mistaken tap can be undone with a second one). Returns the
 * same object before the first toss.
 */
export function toggleDrop(stats: SessionStats): SessionStats {
  const target = dropTarget(stats);
  if (!target) return stats;
  const record = stats.recent[target.index];
  const dropped = !target.dropped;
  const by = dropped ? 1 : -1;
  const recent = [...stats.recent];
  recent[target.index] = { ...record, dropped };
  const marked = (stats.droppedTosses ?? []).filter((t) => t !== target.toss);
  const droppedTosses = dropped ? [...marked, target.toss].sort((a, b) => a - b) : marked;
  return {
    ...stats,
    recent,
    droppedTosses,
    drops: stats.drops + by,
    timesDropped: bump(stats.timesDropped, record.call, by),
    ...(stats.parts ? { parts: dropInPart(stats.parts, target.toss, record.call, by) } : {}),
  };
}

export interface CatchStreak {
  /** Tosses caught in a row since the last drop (the toss in the air not yet counted). */
  current: number;
  /** Longest run of catches in the session so far. */
  best: number;
}

/**
 * Catch streaks: tosses in a row not marked dropped. A toss counts once it is
 * caught (its catch count was reached) or marked; the one still in the air
 * doesn't yet, so the streak never counts a toss that may still be dropped.
 * Undoing a drop joins the two runs again.
 */
export function catchStreak(stats: SessionStats): CatchStreak {
  const latest = stats.recent[stats.recent.length - 1];
  const inAir = latest !== undefined && !latest.caught && !latest.dropped;
  const counted = Math.max(0, stats.tosses - (inAir ? 1 : 0));
  const drops = (stats.droppedTosses ?? []).filter((t) => t >= 1 && t <= stats.tosses);
  let best = 0;
  let previous = 0;
  for (const toss of drops) {
    best = Math.max(best, toss - previous - 1);
    previous = toss;
  }
  const current = Math.max(0, counted - previous);
  return { current, best: Math.max(best, current) };
}

/** Button text and screen-reader hint for Drop, for the current target. */
export function dropButtonText(
  stats: SessionStats,
  names: CallNameOptions = {},
): {
  label: string;
  detail: string | null;
  hint: string;
} | null {
  const target = dropTarget(stats);
  if (!target) return null;
  const label = target.dropped ? 'Undo drop' : 'Drop';
  const which = target.previous ? 'the previous toss' : 'the latest toss';
  const call = statsLabelForCall(target.call, names);
  const detail = target.previous ? `toss ${target.toss} · ${call}` : null;
  const hint = target.dropped
    ? `Counts ${which} (${call}) as caught again`
    : `Marks ${which} (${call}) as dropped`;
  return { label, detail, hint };
}

export interface CallTally {
  call: number;
  label: string;
  times: number;
  /** Share of all tosses, 0..1. */
  share: number;
  /** Times this call was marked dropped. */
  drops: number;
}

export interface StatsSummary {
  tosses: number;
  catches: number;
  drops: number;
  /** Tosses not marked dropped, 0..1; null before the first toss. */
  catchRate: number | null;
  /** "86%", or "–" before the first toss. */
  catchRateLabel: string;
  durationMs: number;
  /** "4:05" style elapsed time. */
  duration: string;
  /** Every call that came up, smallest call first. */
  tally: CallTally[];
  /** Call(s) that came up most often (ties included); empty before the first toss. */
  mostCalled: number[];
  /** Labels of the latest tosses, newest first. */
  latest: string[];
  /** Catches in a row right now (see catchStreak). */
  streak: number;
  /** Longest run of catches this session. */
  bestStreak: number;
}

/** "m:ss", or "h:mm:ss" past an hour. Negative or invalid input reads as 0:00. */
export function formatDuration(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/**
 * Totals for the stats card. With rotation names on (`names`), named calls are
 * labelled by name ("Double") in the tally and the latest calls.
 */
export function summarizeStats(
  stats: SessionStats,
  latestCount = 8,
  names: CallNameOptions = {},
): StatsSummary {
  const label = (call: number) => statsLabelForCall(call, names);
  const durationMs = statsDurationMs(stats);
  const tally = Object.entries(stats.timesCalled)
    .map(([key, times]) => {
      const call = Number(key);
      return {
        call,
        label: label(call),
        times,
        share: stats.tosses ? times / stats.tosses : 0,
        drops: stats.timesDropped[key] ?? 0,
      };
    })
    .sort((a, b) => a.call - b.call);
  const top = Math.max(0, ...tally.map((t) => t.times));
  const catchRate = stats.tosses > 0 ? (stats.tosses - stats.drops) / stats.tosses : null;
  const streak = catchStreak(stats);
  return {
    streak: streak.current,
    bestStreak: streak.best,
    tosses: stats.tosses,
    catches: stats.catches,
    drops: stats.drops,
    catchRate,
    catchRateLabel: catchRate === null ? '–' : `${Math.round(catchRate * 100)}%`,
    durationMs,
    duration: formatDuration(durationMs),
    tally,
    mostCalled: top > 0 ? tally.filter((t) => t.times === top).map((t) => t.call) : [],
    latest: stats.recent
      .slice(-latestCount)
      .reverse()
      .map((r) => (r.dropped ? `${label(r.call)} ✗` : label(r.call))),
  };
}

/**
 * The "called most" figure, short enough for its column: "4, 4&", and past
 * `max` tied calls "1, 2 +3"; "–" before the first toss. Screen readers get
 * the full list (`mostCalledSpoken`).
 */
export function mostCalledLabel(
  mostCalled: readonly number[],
  max = 2,
  names: CallNameOptions = {},
): string {
  if (mostCalled.length === 0) return '–';
  const shown = mostCalled
    .slice(0, max)
    .map((call) => displayLabelForCall(call, names))
    .join(', ');
  const more = mostCalled.length - max;
  return more > 0 ? `${shown} +${more}` : shown;
}

/** Every tied call for screen readers ("4, 4 and"); "none yet" before the first toss. */
export function mostCalledSpoken(
  mostCalled: readonly number[],
  names: CallNameOptions = {},
): string {
  return mostCalled.length
    ? mostCalled.map((call) => statsLabelForCall(call, names)).join(', ')
    : 'none yet';
}

/**
 * The streak line under the stats figures: "Streak 7 · best 12", just
 * "Streak 7" while that is the best, null before the first catch.
 */
export function streakLabel(summary: Pick<StatsSummary, 'streak' | 'bestStreak'>): string | null {
  if (summary.bestStreak === 0) return null;
  return summary.streak === summary.bestStreak
    ? `Streak ${summary.streak}`
    : `Streak ${summary.streak} · best ${summary.bestStreak}`;
}

/** The streak line for screen readers ("7 caught in a row, best 12"). */
export function streakSpoken(summary: Pick<StatsSummary, 'streak' | 'bestStreak'>): string {
  const run = `${summary.streak} caught in a row`;
  return summary.streak === summary.bestStreak ? run : `${run}, best ${summary.bestStreak}`;
}
