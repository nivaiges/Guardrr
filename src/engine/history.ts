/**
 * Past practice sessions: what is kept after Stop so stats survive the next
 * Start and app restarts.
 *
 * A session is reduced to a small record (when, how long, tempo, tosses,
 * drops, how often each call came up and was dropped) built from the same
 * SessionStats the stats card shows. Records are keyed by the wall-clock
 * start time, so re-saving a session (e.g. after a Drop marked just after
 * Stop) replaces it instead of adding a copy. Stored data is untrusted:
 * `parseStoredHistory` never throws and skips records it can't read.
 */

import { isValidCall } from './calls';
import { CallNameOptions, statsLabelForCall } from './practice';
import {
  SessionStats,
  StatsPart,
  catchStreak,
  formatAway,
  formatAwaySpoken,
  formatDuration,
  sameDrill,
  statsDurationMs,
} from './stats';

export const HISTORY_STORAGE_KEY = 'guardrr.history';
export const HISTORY_VERSION = 1;
/** Oldest sessions are forgotten past this many. */
export const HISTORY_LIMIT = 200;

export interface SessionRecord {
  /** Wall-clock start (epoch ms); also the record's identity. */
  startedAt: number;
  durationMs: number;
  /** Tempo when the session was saved (the tempo can change while practicing). */
  bpm: number;
  phraseLength: number;
  tosses: number;
  drops: number;
  timesCalled: Readonly<Record<string, number>>;
  timesDropped: Readonly<Record<string, number>>;
  /**
   * Name of the preset the drill matched when the session was saved (the
   * name at that time: renaming a preset later doesn't rewrite history).
   * Absent for hand-tuned settings and for sessions saved before presets
   * were recorded.
   */
  preset?: string;
  /**
   * The drills of a session that changed tempo, phrase length or preset
   * part-way (a live change, Start changes now, Resume with other settings),
   * in the order first played; a drill played twice is one part. Absent when
   * the whole session was one drill. The fields above stay the session's
   * totals and the drill playing at Stop, so older versions read it as before.
   */
  parts?: readonly SessionPart[];
  /**
   * Longest run of tosses caught in a row (see catchStreak). Absent when
   * nothing was caught and for sessions saved before streaks were kept.
   */
  bestStreak?: number;
  /**
   * The streak goal (catches in a row) set when the session was saved.
   * Absent without one. Whether it was reached follows from bestStreak (see
   * sessionGoal), so a Drop marked after Stop can take it back.
   */
  goal?: number;
  /**
   * True when "Call the ones I drop more often" was on at Stop: the calls
   * leaned towards the ones dropped, so the catch rate reads lower than an
   * even draw would. Absent when it was off (and for older sessions).
   */
  focusDropped?: true;
  /**
   * The toss set (Settings → Goal → Tosses in a set) chosen when the session
   * was saved, in tosses. Absent without one. Whether the set was finished
   * follows from `tosses` (see sessionSet).
   */
  set?: number;
  /**
   * Which set of a round of sets it was (Settings → Goal → Sets, see
   * setRounds.ts): `set` of `sets`. Absent outside a round (no number of
   * sets, or no rest), without a toss set, and for older sessions.
   */
  round?: SessionRound;
  /**
   * How many times the session was resumed (one entry for two or more runs:
   * Resume after Stop or after leaving the screen). Absent when it ran in
   * one go, and for older sessions.
   */
  resumed?: number;
  /**
   * Time away between the runs of a resumed session (Stop or leaving the
   * screen to Resume, all of them), in ms. Only kept with `resumed`; absent
   * for older sessions.
   */
  awayMs?: number;
}

/** Which set of its round a session was: set 2 of 3. */
export interface SessionRound {
  set: number;
  sets: number;
}

/** One drill of a mixed session (see SessionRecord.parts). */
export interface SessionPart {
  bpm: number;
  phraseLength: number;
  preset?: string;
  durationMs: number;
  tosses: number;
  drops: number;
  timesCalled: Readonly<Record<string, number>>;
  timesDropped: Readonly<Record<string, number>>;
}

/** Most parts kept in one record (a performer nudging the tempo a step at a time). */
export const MAX_SESSION_PARTS = 12;

/** Longest preset name kept in a record (custom names are capped at 24). */
export const MAX_RECORD_PRESET_LENGTH = 40;

/** Larger stored goals are taken for corrupt (the app offers up to 20). */
const MAX_RECORD_GOAL = 1000;

export interface SessionContext {
  /** Wall-clock time Start was pressed (epoch ms). */
  startedAt: number;
  bpm: number;
  phraseLength: number;
  /** Name of the preset the drill matches, if any. */
  preset?: string | null;
  /** The streak goal set, in catches in a row; 0, null or absent = none. */
  goal?: number | null;
  /** "Call the ones I drop more often" was on. */
  focusDropped?: boolean;
  /** The toss set chosen, in tosses; 0, null or absent = none. */
  set?: number | null;
  /** Which set of a round it was; null or absent outside a round. Only kept with a set. */
  round?: SessionRound | null;
}

/** Larger stored resume counts are taken for corrupt. */
const MAX_RECORD_RESUMES = 1000;

/** A resume count worth keeping: a whole number, 1 or more. */
const isResumes = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_RECORD_RESUMES;

/** Longer stored times away are taken for corrupt (a Resume is offered for 30 minutes at most). */
export const MAX_RECORD_AWAY_MS = 7 * 86_400_000;

/** The resume fields of a record: the count, and the time away when it reads. */
function withResumes(resumes: unknown, awayMs: unknown): Pick<SessionRecord, 'resumed' | 'awayMs'> {
  if (!isResumes(resumes)) return {};
  const away =
    typeof awayMs === 'number' &&
    Number.isFinite(awayMs) &&
    awayMs >= 0 &&
    awayMs <= MAX_RECORD_AWAY_MS
      ? { awayMs: Math.round(awayMs) }
      : {};
  return { resumed: resumes, ...away };
}

/** A trimmed preset name, or undefined when there is none worth keeping. */
function presetName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name === '') return undefined;
  return name.slice(0, MAX_RECORD_PRESET_LENGTH);
}

/** A streak goal worth keeping: a whole number of catches. */
const isGoal = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_RECORD_GOAL;

/** Larger stored sets are taken for corrupt (the app offers up to 50). */
const MAX_RECORD_SET = 1000;

/** A toss set worth keeping: a whole number of tosses. */
const isSet = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_RECORD_SET;

/** Larger stored rounds are taken for corrupt (the app offers up to 5 sets). */
const MAX_RECORD_ROUND = 100;

/** A round worth keeping: set 1…sets of a whole number of sets (2 or more). */
function roundOf(raw: unknown): SessionRound | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { set, sets } = raw as Record<string, unknown>;
  const whole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
  if (!whole(set) || !whole(sets)) return undefined;
  if (sets < 2 || sets > MAX_RECORD_ROUND || set < 1 || set > sets) return undefined;
  return { set, sets };
}

/** The set and, with it, the round: a round without a set isn't kept. */
function withSet(set: unknown, round: unknown): { set?: number; round?: SessionRound } {
  if (!isSet(set)) return {};
  const ofRound = roundOf(round);
  return ofRound ? { set, round: ofRound } : { set };
}

const withPreset = (raw: unknown): { preset?: string } => {
  const preset = presetName(raw);
  return preset === undefined ? {} : { preset };
};

const addCounts = (
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): Record<string, number> => {
  const out: Record<string, number> = { ...a };
  for (const [k, n] of Object.entries(b)) if (n > 0) out[k] = (out[k] ?? 0) + n;
  return out;
};

/**
 * The parts worth saving from a session's stats: one per drill (a drill
 * played twice is merged), or undefined when it was one drill all along.
 * Past MAX_SESSION_PARTS the oldest drills are folded into the first part
 * kept, so the totals still add up.
 */
export function sessionParts(
  parts: readonly StatsPart[] | undefined,
  totalMs: number,
): SessionPart[] | undefined {
  if (!parts || parts.length < 2) return undefined;
  const merged: { drill: StatsPart; part: SessionPart }[] = [];
  parts.forEach((p, i) => {
    const end = i + 1 < parts.length ? parts[i + 1].fromMs : totalMs;
    const durationMs = Math.max(0, Math.round(end - p.fromMs));
    const same = merged.find((m) => sameDrill(m.drill, p));
    if (same) {
      const m = same.part;
      same.part = {
        ...m,
        durationMs: m.durationMs + durationMs,
        tosses: m.tosses + p.tosses,
        drops: m.drops + p.drops,
        timesCalled: addCounts(m.timesCalled, p.timesCalled),
        timesDropped: addCounts(m.timesDropped, p.timesDropped),
      };
      return;
    }
    merged.push({
      drill: p,
      part: {
        bpm: p.bpm,
        phraseLength: p.phraseLength,
        ...withPreset(p.preset),
        durationMs,
        tosses: p.tosses,
        drops: p.drops,
        timesCalled: { ...p.timesCalled },
        timesDropped: { ...p.timesDropped },
      },
    });
  });
  if (merged.length < 2) return undefined;
  const out = merged.map((m) => m.part);
  while (out.length > MAX_SESSION_PARTS) {
    const [oldest, next, ...rest] = out;
    out.splice(0, out.length, foldPart(next, oldest), ...rest);
  }
  return out;
}

/** `into` with `from`'s tosses, drops and time added (its drill label kept). */
function foldPart(into: SessionPart, from: SessionPart): SessionPart {
  return {
    ...into,
    durationMs: into.durationMs + from.durationMs,
    tosses: into.tosses + from.tosses,
    drops: into.drops + from.drops,
    timesCalled: addCounts(into.timesCalled, from.timesCalled),
    timesDropped: addCounts(into.timesDropped, from.timesDropped),
  };
}

/** The record for a session, or null when nothing was tossed (not worth keeping). */
export function sessionRecord(stats: SessionStats, context: SessionContext): SessionRecord | null {
  if (stats.tosses === 0) return null;
  const durationMs = Math.round(statsDurationMs(stats));
  const parts = sessionParts(stats.parts, durationMs);
  // Capped for stats built without the dropped toss numbers.
  const best = Math.min(catchStreak(stats).best, stats.tosses - stats.drops);
  return {
    startedAt: context.startedAt,
    durationMs,
    bpm: context.bpm,
    phraseLength: context.phraseLength,
    tosses: stats.tosses,
    drops: stats.drops,
    timesCalled: { ...stats.timesCalled },
    timesDropped: { ...stats.timesDropped },
    ...withPreset(context.preset),
    ...(parts ? { parts } : {}),
    ...(best > 0 ? { bestStreak: best } : {}),
    ...(isGoal(context.goal) ? { goal: context.goal } : {}),
    ...(context.focusDropped ? { focusDropped: true as const } : {}),
    ...withSet(context.set, context.round),
    ...withResumes(stats.resumes, stats.awayMs),
  };
}

/**
 * Add a session (newest first), replacing one with the same start time,
 * and keep at most `limit`.
 */
export function upsertSession(
  history: readonly SessionRecord[],
  record: SessionRecord,
  limit = HISTORY_LIMIT,
): SessionRecord[] {
  return [record, ...history.filter((r) => r.startedAt !== record.startedAt)]
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, Math.max(0, limit));
}

export function serializeHistory(history: readonly SessionRecord[]): string {
  return JSON.stringify({ version: HISTORY_VERSION, sessions: history });
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** A call → count map with only valid calls and positive whole counts, or null. */
function parseCallCounts(raw: unknown): Record<string, number> | null {
  if (!isObject(raw)) return null;
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    const call = Number(key);
    if (key.trim() === '' || !isValidCall(call) || !isCount(value)) return null;
    if (value > 0) out[String(call)] = value;
  }
  return out;
}

const sum = (counts: Readonly<Record<string, number>>) =>
  Object.values(counts).reduce((a, b) => a + b, 0);

/** Tosses, drops and per-call counts that agree with each other, or null. */
function parseCounts(
  raw: Json,
): Pick<SessionRecord, 'tosses' | 'drops' | 'timesCalled' | 'timesDropped'> | null {
  const { tosses, drops } = raw;
  if (!isCount(tosses) || !isCount(drops)) return null;
  const timesCalled = parseCallCounts(raw.timesCalled);
  const timesDropped = parseCallCounts(raw.timesDropped);
  if (!timesCalled || !timesDropped) return null;
  // The totals must agree with the per-call counts, or the record is corrupt.
  if (tosses === 0 || sum(timesCalled) !== tosses || sum(timesDropped) !== drops) return null;
  if (Object.entries(timesDropped).some(([k, n]) => n > (timesCalled[k] ?? 0))) return null;
  return { tosses, drops, timesCalled, timesDropped };
}

const isDuration = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isBpm = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

function parsePart(raw: unknown): SessionPart | null {
  if (!isObject(raw)) return null;
  const { bpm, phraseLength, durationMs } = raw;
  if (!isBpm(bpm) || !isCount(phraseLength) || phraseLength < 1 || !isDuration(durationMs)) {
    return null;
  }
  const counts = parseCounts(raw);
  if (!counts) return null;
  return {
    bpm,
    phraseLength,
    ...withPreset(raw.preset),
    durationMs: Math.round(durationMs),
    ...counts,
  };
}

/**
 * A record's parts, or undefined when there are none worth keeping: fewer
 * than two, more than MAX_SESSION_PARTS, any unreadable, or not adding up to
 * the session's totals. Bad parts never cost the session itself.
 */
function parseParts(
  raw: unknown,
  totals: Pick<SessionRecord, 'tosses' | 'drops' | 'timesCalled' | 'timesDropped'>,
): SessionPart[] | undefined {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_SESSION_PARTS) return undefined;
  const parts: SessionPart[] = [];
  for (const item of raw) {
    const part = parsePart(item);
    if (!part) return undefined;
    parts.push(part);
  }
  const called = parts.reduce<Record<string, number>>((c, p) => addCounts(c, p.timesCalled), {});
  const dropped = parts.reduce<Record<string, number>>((c, p) => addCounts(c, p.timesDropped), {});
  const same = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>) =>
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([k, n]) => b[k] === n);
  if (!same(called, totals.timesCalled) || !same(dropped, totals.timesDropped)) return undefined;
  return parts;
}

function parseRecord(raw: unknown): SessionRecord | null {
  if (!isObject(raw)) return null;
  const { startedAt, durationMs, bpm, phraseLength } = raw;
  if (!isCount(startedAt)) return null;
  // Durations come from a sub-millisecond clock; accept fractions, keep whole ms.
  if (!isDuration(durationMs)) return null;
  if (!isBpm(bpm)) return null;
  if (!isCount(phraseLength) || phraseLength < 1) return null;
  const counts = parseCounts(raw);
  if (!counts) return null;
  const parts = parseParts(raw.parts, counts);
  // A streak can't be longer than the tosses that weren't dropped.
  const { bestStreak } = raw;
  const streak =
    isCount(bestStreak) && bestStreak > 0 && bestStreak <= counts.tosses - counts.drops
      ? { bestStreak }
      : {};
  return {
    startedAt,
    durationMs: Math.round(durationMs),
    bpm,
    phraseLength,
    ...counts,
    ...withPreset(raw.preset),
    ...(parts ? { parts } : {}),
    ...streak,
    ...(isGoal(raw.goal) ? { goal: raw.goal } : {}),
    ...(raw.focusDropped === true ? { focusDropped: true as const } : {}),
    ...withSet(raw.set, raw.round),
    ...withResumes(raw.resumed, raw.awayMs),
  };
}

/** History from stored JSON (newest first, duplicates and unreadable records dropped). */
export function parseStoredHistory(json: string | null | undefined): SessionRecord[] {
  if (!json) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!isObject(raw) || !Array.isArray(raw.sessions)) return [];
  let history: SessionRecord[] = [];
  // Oldest first so that for duplicate start times the first-listed one wins.
  for (const item of [...raw.sessions].reverse()) {
    const record = parseRecord(item);
    if (record) history = upsertSession(history, record);
  }
  return history;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Today 6:05 PM", "Yesterday 9:30 AM", "Oct 28 7:00 PM", "Dec 30, 2025 7:00 PM" (local time). */
export function formatSessionDate(startedAt: number, nowMs: number): string {
  const d = new Date(startedAt);
  const h = d.getHours() % 12 || 12;
  const time = `${h}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
  const days = Math.round((startOfDay(nowMs) - startOfDay(startedAt)) / 86_400_000);
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  const sameYear = d.getFullYear() === new Date(nowMs).getFullYear();
  const date = `${MONTHS[d.getMonth()]} ${d.getDate()}${sameYear ? '' : `, ${d.getFullYear()}`}`;
  return `${date} ${time}`;
}

const percent = (rate: number | null) => (rate === null ? '–' : `${Math.round(rate * 100)}%`);
const catchRate = (tosses: number, drops: number) =>
  tosses > 0 ? (tosses - drops) / tosses : null;

/** A session's streak goal and how it went. */
export interface SessionGoal {
  /** Catches in a row aimed for. */
  target: number;
  /** The session's best streak (0 when nothing was caught). */
  best: number;
  reached: boolean;
}

/** How a session did against its streak goal, or null when it had none. */
export function sessionGoal(
  record: Pick<SessionRecord, 'goal' | 'bestStreak'>,
): SessionGoal | null {
  if (!record.goal) return null;
  const best = record.bestStreak ?? 0;
  return { target: record.goal, best, reached: best >= record.goal };
}

/** The line in a History row, worded as on the practice page: "✓ 10 in a row", "7 of 10 in a row". */
export function sessionGoalLabel({ target, best, reached }: SessionGoal): string {
  return reached ? `✓ ${target} in a row` : `${best} of ${target} in a row`;
}

/** The same for screen readers. */
export function sessionGoalSpoken({ target, best, reached }: SessionGoal): string {
  return reached
    ? `streak goal of ${target} reached`
    : `streak goal not reached, ${best} of ${target} in a row`;
}

/**
 * The line under a session's date when its calls leaned towards the dropped
 * ones (short: it shares the date column with the drill).
 */
export const FOCUS_ROW_LABEL = 'Drops called more';

/** "Dropped calls more often in 2 of 5 sessions": why the catch rate may read lower. */
export function focusSessionsLabel({ focused, sessions }: { focused: number; sessions: number }) {
  return `Dropped calls more often in ${focused} of ${sessions} ${sessions === 1 ? 'session' : 'sessions'}`;
}

/** A session's toss set and how far it got. */
export interface SessionSet {
  /** Tosses in the set. */
  target: number;
  /** Tosses made, never more than the set. */
  tosses: number;
  done: boolean;
  /** Which set of its round it was, in a round of sets. */
  round?: SessionRound;
}

/** How far a session got through its toss set, or null when it had none. */
export function sessionSet(
  record: Pick<SessionRecord, 'set' | 'tosses' | 'round'>,
): SessionSet | null {
  if (!record.set) return null;
  const tosses = Math.min(record.tosses, record.set);
  return {
    target: record.set,
    tosses,
    done: tosses === record.set,
    ...(record.round ? { round: { ...record.round } } : {}),
  };
}

/**
 * The line in a History row: "✓ Set of 20", or "Set: 12 of 20" for a set
 * stopped early; in a round, "✓ Set 2 of 3" (the row's tosses say how many:
 * a longer line is cut short in the narrow column) or "Set 2 of 3: 12 of 20".
 */
export function sessionSetLabel({ target, tosses, done, round }: SessionSet): string {
  if (round) {
    const which = `Set ${round.set} of ${round.sets}`;
    return done ? `✓ ${which}` : `${which}: ${tosses} of ${target}`;
  }
  return done ? `✓ Set of ${target}` : `Set: ${tosses} of ${target}`;
}

/** The same for screen readers. */
export function sessionSetSpoken({ target, tosses, done, round }: SessionSet): string {
  if (round) {
    const which = `set ${round.set} of ${round.sets}, ${target} tosses`;
    return done ? `${which}, finished` : `${which}, stopped after ${tosses}`;
  }
  return done ? `set of ${target} finished` : `set of ${target} stopped after ${tosses}`;
}

/** "Set finished in 3 of 4 sessions"; only the sessions with a set count. */
export function setsFinishedLabel({ done, sessions }: { done: number; sessions: number }) {
  return `Set finished in ${done} of ${sessions} ${sessions === 1 ? 'session' : 'sessions'}`;
}

/** The sessions of one round of sets, as History tells them apart (see historyRounds). */
export interface HistoryRound {
  /** When its first session (in History) started. */
  startedAt: number;
  /** Sets in the round. */
  sets: number;
  /** Tosses in each set. */
  target: number;
  /** Which sets of it are in History, in the order played ([1, 2, 3]). */
  played: number[];
  /** Every set of it is in History, from set 1 on, and each was finished. */
  done: boolean;
  tosses: number;
  drops: number;
}

/**
 * The rounds of sets in a history, oldest first. Sessions don't keep which
 * round they were part of, so a round is told by its sets following on: a
 * session of a round joins the one before it when it is the next set of the
 * same number of sets and the same set length; anything else (set 1 again, a
 * set left out by a Delete, another drill in between) begins a new round.
 */
export function historyRounds(history: readonly SessionRecord[]): HistoryRound[] {
  const rounds: HistoryRound[] = [];
  let open: HistoryRound | null = null;
  let openDone = true;
  const close = () => {
    if (open) {
      open.done = openDone && open.played[0] === 1 && open.played.length === open.sets;
      rounds.push(open);
    }
    open = null;
    openDone = true;
  };
  for (const r of [...history].sort((a, b) => a.startedAt - b.startedAt)) {
    const set = sessionSet(r);
    const round = set?.round;
    if (!set || !round) {
      close();
      continue;
    }
    const current: HistoryRound | null = open;
    const follows =
      current !== null &&
      current.sets === round.sets &&
      current.target === set.target &&
      current.played[current.played.length - 1] + 1 === round.set;
    if (!follows) {
      close();
      open = {
        startedAt: r.startedAt,
        sets: round.sets,
        target: set.target,
        played: [],
        done: false,
        tosses: 0,
        drops: 0,
      };
    }
    const into = open as HistoryRound;
    into.played.push(round.set);
    into.tosses += r.tosses;
    into.drops += r.drops;
    openDone = openDone && set.done;
  }
  close();
  return rounds;
}

/** "All sets done in 1 of 2 rounds"; only the sessions played in a round count. */
export function roundsFinishedLabel({ done, rounds }: { done: number; rounds: number }) {
  return `All sets done in ${done} of ${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
}

/** "Streak goal reached in 3 of 5 sessions"; only the sessions with a goal count. */
export function goalsReachedLabel({ reached, sessions }: { reached: number; sessions: number }) {
  return `Streak goal reached in ${reached} of ${sessions} ${sessions === 1 ? 'session' : 'sessions'}`;
}

export interface SessionRow {
  startedAt: number;
  date: string;
  tosses: number;
  drops: number;
  duration: string;
  /** "86%" */
  caught: string;
  bpm: number;
  phraseLength: number;
  /** Preset name, or null for hand-tuned settings / older sessions. */
  preset: string | null;
  /** The drills of a mixed session (see SessionRecord.parts); absent for one drill. */
  parts?: readonly SessionPart[];
  /** The streak goal and how it went, or null without one. */
  goal: SessionGoal | null;
  /** The calls leaned towards the dropped ones (see SessionRecord.focusDropped). */
  focusDropped: boolean;
  /** The toss set and how far it got, or null without one. */
  set: SessionSet | null;
  /** Times the session was resumed (see SessionRecord.resumed); absent when never. */
  resumed?: number;
  /** Time away between its runs (see SessionRecord.awayMs); absent when unknown. */
  awayMs?: number;
}

/**
 * The History row's line for a resumed session: "Resumed", "Resumed 2×", and
 * with the time away "Resumed · 4 min away".
 */
export function sessionResumedLabel(times: number, awayMs?: number): string {
  const label = times > 1 ? `Resumed ${times}×` : 'Resumed';
  return awayMs === undefined ? label : `${label} · ${formatAway(awayMs)} away`;
}

/** The same for screen readers: "resumed once", "resumed 2 times, 4 minutes away". */
export function sessionResumedSpoken(times: number, awayMs?: number): string {
  const spoken = times > 1 ? `resumed ${times} times` : 'resumed once';
  return awayMs === undefined ? spoken : `${spoken}, ${formatAwaySpoken(awayMs)} away`;
}

/** Drill label, as kept in a record or one of its parts. */
type DrillOf = SessionDrill;

/** "a → b", or "a → … → z" past three steps. */
function steps(labels: readonly string[]): string {
  return labels.length > 3 ? `${labels[0]} → … → ${labels[labels.length - 1]}` : labels.join(' → ');
}

/** Each distinct value in first-played order, consecutive repeats collapsed. */
function changes<T>(values: readonly T[]): T[] {
  return values.filter((v, i) => i === 0 || v !== values[i - 1]);
}

/**
 * The line for a mixed session, naming what changed: "Quads 155 · 140 → 155
 * BPM" (one preset, tempo changed), "140 → 155 BPM · 16 counts" (hand-tuned,
 * tempo changed), otherwise each drill in turn ("140 BPM → Quads 155").
 */
function mixedDetail(parts: readonly DrillOf[]): string {
  const presets = new Set(parts.map((p) => p.preset ?? null));
  const phrases = new Set(parts.map((p) => p.phraseLength));
  const bpms = steps(changes(parts.map((p) => String(p.bpm))));
  const [only] = [...presets];
  if (presets.size === 1 && only) return `${only} · ${bpms} BPM`;
  if (presets.size === 1 && phrases.size === 1) {
    return `${bpms} BPM · ${parts[0].phraseLength} counts`;
  }
  // Short enough for the line under the date: the phrase only when it changed.
  const label = (p: DrillOf) =>
    p.preset ?? (phrases.size === 1 ? `${p.bpm} BPM` : `${p.bpm} BPM · ${p.phraseLength}`);
  return steps(changes(parts.map(label)));
}

/**
 * The line under a session's date: the preset and tempo ("Quads 155 · 155
 * BPM"), or tempo and phrase length for hand-tuned settings ("120 BPM · 16
 * counts"). A mixed session names what changed ("Quads 155 · 140 → 155 BPM").
 */
export function sessionRowDetail(
  row: Pick<SessionRow, 'preset' | 'bpm' | 'phraseLength' | 'parts'>,
): string {
  if (row.parts && row.parts.length > 1) return mixedDetail(row.parts);
  return row.preset
    ? `${row.preset} · ${row.bpm} BPM`
    : `${row.bpm} BPM · ${row.phraseLength} counts`;
}

export interface CallHistory {
  call: number;
  label: string;
  times: number;
  drops: number;
  /** Share of this call's tosses not marked dropped, 0..1. */
  catchRate: number;
  caught: string;
}

export interface HistorySummary {
  sessions: number;
  tosses: number;
  drops: number;
  catchRate: number | null;
  caught: string;
  totalDuration: string;
  /** Every call that ever came up, smallest first. */
  calls: CallHistory[];
  /** Calls with the lowest catch rate (at least one drop), worst first; at most 3. */
  hardest: CallHistory[];
  /** The newest `rowCount` sessions. */
  rows: SessionRow[];
  /**
   * The longest catch streak of the sessions shown (the earliest session
   * with it on a tie), or null when none kept one.
   */
  bestStreak: { streak: number; startedAt: number; date: string } | null;
  /** How many of the sessions that had a streak goal reached it, or null when none had one. */
  goals: { reached: number; sessions: number } | null;
  /**
   * How many of the sessions shown had "Call the ones I drop more often" on,
   * or null when none did (so older histories read as before).
   */
  focus: { focused: number; sessions: number } | null;
  /** How many of the sessions that had a toss set finished it, or null when none had one. */
  sets: { done: number; sessions: number } | null;
  /**
   * How many of the rounds of sets shown had every set done (see
   * historyRounds), or null when no session was played in a round.
   */
  rounds: { done: number; rounds: number } | null;
}

/**
 * Totals over saved sessions. With rotation names on (`names`), named calls
 * are labelled by today's names ("Double"): sessions keep counts, so a call
 * reads by whatever name it has now.
 */
export function summarizeHistory(
  history: readonly SessionRecord[],
  nowMs: number,
  rowCount = 10,
  names: CallNameOptions = {},
): HistorySummary {
  let tosses = 0;
  let drops = 0;
  let durationMs = 0;
  const times: Record<string, number> = {};
  const dropped: Record<string, number> = {};
  for (const r of history) {
    tosses += r.tosses;
    drops += r.drops;
    durationMs += r.durationMs;
    for (const [k, n] of Object.entries(r.timesCalled)) times[k] = (times[k] ?? 0) + n;
    for (const [k, n] of Object.entries(r.timesDropped)) dropped[k] = (dropped[k] ?? 0) + n;
  }
  const calls = Object.entries(times)
    .map(([key, n]) => {
      const d = dropped[key] ?? 0;
      const rate = (n - d) / n;
      return {
        call: Number(key),
        label: statsLabelForCall(Number(key), names),
        times: n,
        drops: d,
        catchRate: rate,
        caught: percent(rate),
      };
    })
    .sort((a, b) => a.call - b.call);
  const hardest = calls
    .filter((c) => c.drops > 0)
    .sort((a, b) => a.catchRate - b.catchRate || b.times - a.times || a.call - b.call)
    .slice(0, 3);
  const rate = catchRate(tosses, drops);
  let best: SessionRecord | null = null;
  for (const r of history) {
    if (!r.bestStreak) continue;
    // Newest first: on a tie the older session set the record first.
    if (!best || r.bestStreak >= (best.bestStreak ?? 0)) best = r;
  }
  const goals = history.map(sessionGoal).filter((g): g is SessionGoal => g !== null);
  const focused = history.filter((r) => r.focusDropped).length;
  const sets = history.map(sessionSet).filter((x): x is SessionSet => x !== null);
  const rounds = historyRounds(history);
  return {
    rounds:
      rounds.length > 0
        ? { done: rounds.filter((x) => x.done).length, rounds: rounds.length }
        : null,
    sets:
      sets.length > 0 ? { done: sets.filter((x) => x.done).length, sessions: sets.length } : null,
    focus: focused > 0 ? { focused, sessions: history.length } : null,
    goals:
      goals.length > 0
        ? { reached: goals.filter((g) => g.reached).length, sessions: goals.length }
        : null,
    bestStreak:
      best && best.bestStreak
        ? {
            streak: best.bestStreak,
            startedAt: best.startedAt,
            date: formatSessionDate(best.startedAt, nowMs),
          }
        : null,
    sessions: history.length,
    tosses,
    drops,
    catchRate: rate,
    caught: percent(rate),
    totalDuration: formatDuration(durationMs),
    calls,
    hardest,
    rows: history.slice(0, rowCount).map((r) => ({
      startedAt: r.startedAt,
      date: formatSessionDate(r.startedAt, nowMs),
      tosses: r.tosses,
      drops: r.drops,
      duration: formatDuration(r.durationMs),
      caught: percent(catchRate(r.tosses, r.drops)),
      bpm: r.bpm,
      phraseLength: r.phraseLength,
      preset: r.preset ?? null,
      goal: sessionGoal(r),
      focusDropped: r.focusDropped === true,
      set: sessionSet(r),
      ...(r.parts ? { parts: r.parts } : {}),
      ...(r.resumed ? { resumed: r.resumed } : {}),
      ...(r.resumed && r.awayMs !== undefined ? { awayMs: r.awayMs } : {}),
    })),
  };
}

/**
 * Deleting sessions. The history and the start times deleted since the app
 * opened travel together, so a session deleted right after Stop isn't
 * brought back by a late re-save (a Drop marked or undone after Stop, or the
 * app going to the background) — only Undo brings it back.
 */
export interface HistoryState {
  /** Newest first. */
  sessions: readonly SessionRecord[];
  /** Start times deleted (and not undone) since the app opened. */
  deleted: readonly number[];
  /**
   * Drills deleted from mixed sessions (and not undone) since the app opened,
   * so a late re-save of the session stays without them. Absent when none.
   */
  trimmed?: readonly SessionTrim[];
}

/** Drills deleted from one mixed session (see deleteDrillsFromHistory). */
export interface SessionTrim {
  startedAt: number;
  /** The drills taken out. */
  drills: readonly SessionDrill[];
  /** The newest whole copy of the session, for Undo and re-saves. */
  full: SessionRecord;
}

export const EMPTY_HISTORY_STATE: HistoryState = { sessions: [], deleted: [] };

/**
 * Save a session unless it was deleted; returns the same state when ignored.
 * A session with drills deleted is saved without them (and its whole copy
 * kept for Undo); ignored when nothing else is left.
 */
export function saveToHistory(
  state: HistoryState,
  record: SessionRecord,
  limit = HISTORY_LIMIT,
): HistoryState {
  if (state.deleted.includes(record.startedAt)) return state;
  const trim = state.trimmed?.find((t) => t.startedAt === record.startedAt);
  if (!trim) return { ...state, sessions: upsertSession(state.sessions, record, limit) };
  const left = withoutDrills(record, trim.drills);
  if (!left) return state;
  return {
    ...state,
    sessions: upsertSession(state.sessions, left, limit),
    trimmed: state.trimmed?.map((t) => (t === trim ? { ...t, full: record } : t)),
  };
}

/** What a drill is played as (a session's own label, or one of its parts'). */
export type SessionDrill = Pick<SessionPart, 'bpm' | 'phraseLength' | 'preset'>;

const isDrill = (a: SessionDrill, b: SessionDrill): boolean =>
  a.bpm === b.bpm && a.phraseLength === b.phraseLength && (a.preset ?? null) === (b.preset ?? null);

/** The drills of a session: its parts, or the session itself when it was one drill. */
const drillsOf = (record: SessionRecord): readonly SessionDrill[] =>
  record.parts && record.parts.length > 0 ? record.parts : [record];

/**
 * A session without some of its drills: the totals are the parts left, the
 * label stays the drill at Stop when it is left (else the last part left),
 * and the best streak and goal go, as they can't be credited to the parts left.
 * The same record when none of the drills are in it; null when nothing would
 * be left (or the session was one drill, which has no parts to take out).
 */
export function withoutDrills(
  record: SessionRecord,
  drills: readonly SessionDrill[],
): SessionRecord | null {
  const parts = record.parts;
  if (!parts || parts.length === 0) return drills.some((d) => isDrill(d, record)) ? null : record;
  const left = parts.filter((p) => !drills.some((d) => isDrill(d, p)));
  if (left.length === parts.length) return record;
  if (left.length === 0) return null;
  const stop = left.find((p) => isDrill(p, record)) ?? left[left.length - 1];
  // The session's best streak may have run through the drills taken out, and
  // so may the goal have been reached there; the set counted every drill's tosses.
  const {
    preset: _preset,
    parts: _parts,
    bestStreak: _streak,
    goal: _goal,
    set: _set,
    round: _round,
    ...rest
  } = record;
  return {
    ...rest,
    bpm: stop.bpm,
    phraseLength: stop.phraseLength,
    ...withPreset(stop.preset),
    durationMs: left.reduce((t, p) => t + p.durationMs, 0),
    tosses: left.reduce((t, p) => t + p.tosses, 0),
    drops: left.reduce((t, p) => t + p.drops, 0),
    timesCalled: left.reduce<Record<string, number>>((c, p) => addCounts(c, p.timesCalled), {}),
    timesDropped: left.reduce<Record<string, number>>((c, p) => addCounts(c, p.timesDropped), {}),
    ...(left.length > 1 ? { parts: left } : {}),
  };
}

export interface HistoryDeletion {
  state: HistoryState;
  /** The records taken out (newest first), for Undo; empty when nothing matched. */
  removed: SessionRecord[];
}

/** Delete the sessions with these start times. */
export function deleteFromHistory(
  state: HistoryState,
  startedAts: readonly number[],
): HistoryDeletion {
  const ids = new Set(startedAts);
  const removed = state.sessions.filter((r) => ids.has(r.startedAt));
  if (removed.length === 0) return { state, removed };
  const gone = new Set(removed.map((r) => r.startedAt));
  return {
    state: {
      ...state,
      sessions: state.sessions.filter((r) => !gone.has(r.startedAt)),
      deleted: [...state.deleted.filter((t) => !gone.has(t)), ...gone],
    },
    removed,
  };
}

/**
 * Delete some drills of one session — what a filtered History row shows of
 * a mixed session (e.g. just its 155 BPM part) — leaving the rest. Deletes
 * the whole session when nothing else would be left. `removed` holds the
 * session as it was, for Undo (restoreToHistory).
 */
export function deleteDrillsFromHistory(
  state: HistoryState,
  startedAt: number,
  drills: readonly SessionDrill[],
): HistoryDeletion {
  const record = state.sessions.find((r) => r.startedAt === startedAt);
  if (!record) return { state, removed: [] };
  const left = withoutDrills(record, drills);
  if (left === record) return { state, removed: [] };
  if (!left) return deleteFromHistory(state, [startedAt]);
  const taken = drillsOf(record).filter((p) => drills.some((d) => isDrill(d, p)));
  const trims = state.trimmed ?? [];
  const trim = trims.find((t) => t.startedAt === startedAt);
  const next: SessionTrim = trim
    ? { ...trim, drills: [...trim.drills, ...taken] }
    : { startedAt, drills: taken, full: record };
  return {
    state: {
      ...state,
      sessions: state.sessions.map((r) => (r === record ? left : r)),
      trimmed: [...trims.filter((t) => t !== trim), next],
    },
    removed: [record],
  };
}

/**
 * Delete what a filtered History shows: each shown session that is the whole
 * session is deleted, and a mixed session narrowed to some of its parts loses
 * just those parts (the rest stays). `removed` holds every session as it was,
 * for one Undo (restoreToHistory).
 */
export function deleteShownFromHistory(
  state: HistoryState,
  shown: readonly SessionRecord[],
): HistoryDeletion {
  let next = state;
  const removed: SessionRecord[] = [];
  for (const row of shown) {
    const whole = next.sessions.find((r) => r.startedAt === row.startedAt);
    if (!whole) continue;
    const drills = drillsOf(row);
    const deletion =
      drills.length < drillsOf(whole).length
        ? deleteDrillsFromHistory(next, row.startedAt, drills)
        : deleteFromHistory(next, [row.startedAt]);
    next = deletion.state;
    removed.push(...deletion.removed);
  }
  return { state: next, removed };
}

/**
 * "Deleted 3 sessions (Quads 155 · 155 BPM)" after deleting what a filter
 * showed; "Deleted 1 session (155 BPM)" for one.
 */
export function filteredDeletionMessage(count: number, filterLabel: string): string {
  return `Deleted ${count} ${count === 1 ? 'session' : 'sessions'} (${filterLabel})`;
}

/** Delete every session. */
export function clearHistory(state: HistoryState): HistoryDeletion {
  return deleteFromHistory(
    state,
    state.sessions.map((r) => r.startedAt),
  );
}

/**
 * Undo a deletion: put the records back (a session saved again since keeps
 * its newer copy) and allow them to be saved again.
 */
export function restoreToHistory(
  state: HistoryState,
  records: readonly SessionRecord[],
  limit = HISTORY_LIMIT,
): HistoryState {
  const back = new Set(records.map((r) => r.startedAt));
  const kept = new Set(state.sessions.map((r) => r.startedAt));
  let trimmed = state.trimmed ?? [];
  // Undoing a drill delete: the session is still listed, without drills `r` had.
  const untrimmed: SessionRecord[] = [];
  for (const r of records) {
    const trim = trimmed.find((t) => t.startedAt === r.startedAt);
    if (!trim || !kept.has(r.startedAt)) continue;
    const had = drillsOf(r);
    const drills = trim.drills.filter((d) => !had.some((h) => isDrill(h, d)));
    trimmed = trimmed.filter((t) => t !== trim);
    if (drills.length > 0) trimmed = [...trimmed, { ...trim, drills }];
    untrimmed.push(withoutDrills(trim.full, drills) ?? trim.full);
  }
  const sessions = [...untrimmed, ...records.filter((r) => !kept.has(r.startedAt))].reduce<
    readonly SessionRecord[]
  >((h, r) => upsertSession(h, r, Infinity), state.sessions);
  return {
    sessions: sessions.slice(0, Math.max(0, limit)),
    deleted: state.deleted.filter((t) => !back.has(t)),
    ...(trimmed.length > 0 ? { trimmed } : {}),
  };
}

/** "155 BPM · 16 counts", "Quads 155 · 155 BPM", or "140 → 155 BPM · 16 counts" for several. */
export function drillsLabel(drills: readonly SessionDrill[]): string {
  const [first] = drills;
  return sessionRowDetail({
    bpm: first.bpm,
    phraseLength: first.phraseLength,
    preset: first.preset ?? null,
    ...(drills.length > 1 ? { parts: drills as readonly SessionPart[] } : {}),
  });
}

/**
 * "Deleted Today 6:05 PM" for one session, "Deleted 12 sessions" for more;
 * with the drills taken out of a mixed session, "Deleted 155 BPM · 16
 * counts from Today 6:05 PM".
 */
export function deletionMessage(
  removed: readonly SessionRecord[],
  nowMs: number,
  drills?: readonly SessionDrill[],
): string {
  if (removed.length === 1) {
    const date = formatSessionDate(removed[0].startedAt, nowMs);
    return drills && drills.length > 0
      ? `Deleted ${drillsLabel(drills)} from ${date}`
      : `Deleted ${date}`;
  }
  return `Deleted ${removed.length} sessions`;
}
