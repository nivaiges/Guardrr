/**
 * History as CSV, for sharing with a coach (Messages, Mail, Notes, Files…)
 * and opening in a spreadsheet.
 *
 * One row per drill played, newest session first like the History card: a
 * session that changed tempo, phrase length or preset part-way (see
 * SessionRecord.parts) gets one row per part, in the order played, each with
 * that drill's BPM, preset, minutes, tosses and calls, and a last "Part"
 * column ("1 of 2"). The rows of a session add up to its totals, so a coach
 * summing a column gets the right numbers, and every toss sits next to the
 * tempo it was thrown at. Without mixed sessions the export has no "Part"
 * column and reads exactly as before. Dates are local
 * and sortable (2026-11-08, 18:05). Per-call counts go in one cell each
 * ("3: 4; 3&: 2"), with "&" for an "and" call. Preset names are typed by
 * the performer, so every cell is escaped, including a leading = + - @ that
 * a spreadsheet would otherwise run as a formula.
 *
 * With Settings → Calls → "Say calls as: Rotations", two more columns repeat
 * the calls and drops by today's rotation names ("Double: 2; 4: 1"), the
 * same labels History shows. The count columns stay first and unchanged, so
 * a coach's sheet built on them keeps working.
 *
 * When a session in the export was practiced with "Call the ones I drop more
 * often", a **Dropped calls more often** column says which ("yes" on each of
 * its rows), since those sessions' catch rates read lower. It goes before
 * "Part", and exports without such a session don't have it.
 *
 * When a session in the export was practiced as a toss set (Settings → Goal
 * → Tosses in a set), **Set** (its length, "20") and **Set finished** ("yes"
 * or "no") columns follow, repeated on each part of a mixed session like the
 * column above (the set ran across every drill). Exports without a set don't
 * have them.
 *
 * When a session in the export was one set of a round of sets (Settings →
 * Goal → Sets), a **Round** column after them says which ("2 of 3"; empty
 * outside a round), so a coach can sort a round's sets together. Exports
 * without a round don't have it.
 *
 * When a session in the export caught tosses in a row, a **Best streak**
 * column follows ("9": its longest run of catches; empty for a session
 * without one). When a session had a streak goal (Settings → Goal),
 * **Streak goal** ("10") and **Goal reached** ("yes" / "no") follow it. Like
 * the set, a session's streak and goal ran across all its drills, so they are
 * repeated on each part of a mixed session: a coach sums Tosses, not streaks.
 * Exports without them don't have these columns.
 */

import { isValidCall } from './calls';
import { SessionPart, SessionRecord, sessionGoal, sessionSet } from './history';
import { CallNameOptions, rotationNameForCall } from './practice';

export const HISTORY_CSV_HEADER = [
  'Date',
  'Time',
  'Preset',
  'BPM',
  'Counts per phrase',
  'Minutes',
  'Tosses',
  'Dropped',
  'Caught %',
  'Calls',
  'Drops by call',
] as const;

/** The extra columns when calls are named by rotation. */
export const HISTORY_CSV_NAME_HEADER = ['Calls by name', 'Drops by name'] as const;

/** The column marking sessions whose calls leaned towards the dropped ones. */
export const HISTORY_CSV_FOCUS_HEADER = 'Dropped calls more often';

/** The columns for sessions practiced as a toss set: its length, and whether it was finished. */
export const HISTORY_CSV_SET_HEADER = ['Set', 'Set finished'] as const;

/** The column for sessions played in a round of sets: "2 of 3". */
export const HISTORY_CSV_ROUND_HEADER = 'Round';

/** The column with a session's longest run of catches in a row. */
export const HISTORY_CSV_STREAK_HEADER = 'Best streak';

/** The columns for sessions with a streak goal: its length, and whether it was reached. */
export const HISTORY_CSV_GOAL_HEADER = ['Streak goal', 'Goal reached'] as const;

/** The column with how many times a session was resumed (one entry for two or more runs). */
export const HISTORY_CSV_RESUMED_HEADER = 'Resumed';

/** The column with the minutes a resumed session spent away between its runs. */
export const HISTORY_CSV_AWAY_HEADER = 'Minutes away';

/** The last column when the export has a mixed session: "1 of 2". */
export const HISTORY_CSV_PART_HEADER = 'Part';

/** True when some session in `history` was played as more than one drill. */
export function csvUsesParts(history: readonly SessionRecord[]): boolean {
  return history.some((r) => (r.parts?.length ?? 0) > 1);
}

/** True when some session in `history` leaned towards the dropped calls. */
export function csvUsesFocus(history: readonly SessionRecord[]): boolean {
  return history.some((r) => r.focusDropped === true);
}

/** True when some session in `history` was practiced as a toss set. */
export function csvUsesSets(history: readonly SessionRecord[]): boolean {
  return history.some((r) => sessionSet(r) !== null);
}

/** True when some session in `history` was one set of a round of sets. */
export function csvUsesRounds(history: readonly SessionRecord[]): boolean {
  return history.some((r) => sessionSet(r)?.round !== undefined);
}

/** True when some session in `history` caught tosses in a row. */
export function csvUsesStreaks(history: readonly SessionRecord[]): boolean {
  return history.some((r) => (r.bestStreak ?? 0) > 0);
}

/** True when some session in `history` had a streak goal. */
export function csvUsesGoals(history: readonly SessionRecord[]): boolean {
  return history.some((r) => sessionGoal(r) !== null);
}

/** True when some session in `history` was resumed. */
export function csvUsesResumes(history: readonly SessionRecord[]): boolean {
  return history.some((r) => (r.resumed ?? 0) > 0);
}

/** True when some resumed session in `history` knows its time away. */
export function csvUsesAway(history: readonly SessionRecord[]): boolean {
  return history.some((r) => (r.resumed ?? 0) > 0 && r.awayMs !== undefined);
}

/** True when the export should carry the name columns. */
export function csvUsesNames(names: CallNameOptions = {}): boolean {
  return names.callNaming === 'rotations' && names.rotationMap !== undefined;
}

/**
 * Which of the optional columns an export carries. Every column a session
 * doesn't need is left out, so a plain history reads exactly as before.
 */
export interface CsvColumns {
  /** "Part": some session was played as more than one drill. */
  parts: boolean;
  /** "Dropped calls more often": some session leaned towards the dropped calls. */
  focus: boolean;
  /** "Set" and "Set finished": some session was a toss set. */
  sets: boolean;
  /** "Round": some session was one set of a round of sets. */
  rounds: boolean;
  /** "Best streak": some session caught tosses in a row. */
  streaks: boolean;
  /** "Streak goal" and "Goal reached": some session had a streak goal. */
  goals: boolean;
  /** "Resumed": some session was resumed. */
  resumed: boolean;
  /** "Minutes away": some resumed session knows its time away (needs `resumed`). */
  away?: boolean;
}

/** The optional columns `history` needs. */
export function csvColumnsFor(history: readonly SessionRecord[]): CsvColumns {
  return {
    parts: csvUsesParts(history),
    focus: csvUsesFocus(history),
    sets: csvUsesSets(history),
    rounds: csvUsesRounds(history),
    streaks: csvUsesStreaks(history),
    goals: csvUsesGoals(history),
    resumed: csvUsesResumes(history),
    away: csvUsesAway(history),
  };
}

/**
 * The header row's cells for these naming options, with the optional
 * `columns` turned on (all off when left out): "Dropped calls more often",
 * the set columns, "Round", "Best streak", the goal columns, "Resumed",
 * "Minutes away" and, last, "Part".
 */
export function historyCsvHeader(
  names: CallNameOptions = {},
  columns: Partial<CsvColumns> = {},
): string[] {
  const { parts, focus, sets, rounds, streaks, goals, resumed, away } = columns;
  return [
    ...HISTORY_CSV_HEADER,
    ...(csvUsesNames(names) ? HISTORY_CSV_NAME_HEADER : []),
    ...(focus ? [HISTORY_CSV_FOCUS_HEADER] : []),
    ...(sets ? HISTORY_CSV_SET_HEADER : []),
    ...(rounds ? [HISTORY_CSV_ROUND_HEADER] : []),
    ...(streaks ? [HISTORY_CSV_STREAK_HEADER] : []),
    ...(goals ? HISTORY_CSV_GOAL_HEADER : []),
    ...(resumed ? [HISTORY_CSV_RESUMED_HEADER] : []),
    ...(resumed && away ? [HISTORY_CSV_AWAY_HEADER] : []),
    ...(parts ? [HISTORY_CSV_PART_HEADER] : []),
  ];
}

/** One CSV cell: quoted when needed, formulas defused. */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value === 'string') text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-11-08" and "18:05" in local time. */
export function csvDateTime(epochMs: number): { date: string; time: string } {
  const d = new Date(epochMs);
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** "3", or "3&" for an "and" call. */
const countLabel = (call: number) =>
  Number.isInteger(call) ? String(call) : `${Math.floor(call)}&`;

/**
 * "3: 4; 3&: 2" — calls smallest first, "&" for an "and" call. With `label`,
 * each call is written by that label instead ("Triple: 4; Quad: 2").
 */
export function callCountsCell(
  counts: Readonly<Record<string, number>>,
  label: (call: number) => string = countLabel,
): string {
  return Object.entries(counts)
    .map(([key, n]) => [Number(key), n] as const)
    .filter(([call, n]) => isValidCall(call) && n > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([call, n]) => `${label(call)}: ${n}`)
    .join('; ');
}

/** "Double" for a named call, the count ("4", "4&") for one without a name. */
export function csvNameLabel(call: number, names: CallNameOptions): string {
  return rotationNameForCall(call, names) ?? countLabel(call);
}

/** Minutes with one decimal ("5.3"); sessions are short, seconds are noise. */
const minutes = (ms: number) => String(Math.round(ms / 6_000) / 10);

/** The drill and counts written on one row: a whole session or one of its parts. */
type RowData = Pick<
  SessionPart,
  | 'bpm'
  | 'phraseLength'
  | 'preset'
  | 'durationMs'
  | 'tosses'
  | 'drops'
  | 'timesCalled'
  | 'timesDropped'
>;

/** The cells of one row, without the "Part" cell. */
function rowCells(startedAt: number, r: RowData, names: CallNameOptions): (string | number)[] {
  const { date, time } = csvDateTime(startedAt);
  // A part can be thrown no tosses (the tempo changed again before the first).
  const caught = r.tosses > 0 ? Math.round(((r.tosses - r.drops) / r.tosses) * 100) : '';
  const byName = (call: number) => csvNameLabel(call, names);
  const nameCells = csvUsesNames(names)
    ? [callCountsCell(r.timesCalled, byName), callCountsCell(r.timesDropped, byName)]
    : [];
  return [
    date,
    time,
    r.preset ?? '',
    r.bpm,
    r.phraseLength,
    minutes(r.durationMs),
    r.tosses,
    r.drops,
    caught,
    callCountsCell(r.timesCalled),
    callCountsCell(r.timesDropped),
    ...nameCells,
  ];
}

const joinRow = (cells: readonly (string | number)[]) => cells.map(csvCell).join(',');

/** One row with the session's totals, labelled with the drill at Stop. */
export function sessionCsvRow(r: SessionRecord, names: CallNameOptions = {}): string {
  return joinRow(rowCells(r.startedAt, r, names));
}

/**
 * The rows for one session: one per part for a mixed session (in the order
 * played, "1 of 3"…), else one row. With `focusColumn`, every row has the
 * cells of the optional `columns` (by default the ones this session needs).
 * With `focus`, every row has the "Dropped calls more often" cell ("yes" or
 * empty; the whole session was practiced that way). With `sets`, every row
 * has the session's set length and "yes" / "no" for finished (both empty
 * without a set). With `rounds`, every row has the session's place in its
 * round ("2 of 3", empty outside one). With `streaks`, every row has the
 * session's best streak (empty without one). With `goals`, every row has the
 * session's streak goal and "yes" / "no" for reached (both empty without a
 * goal). With `resumed`, every row has the times the session was resumed
 * (empty when never), and with `away` too its minutes away (empty when not
 * known). With `parts`, every row ends with the
 * "Part" cell (empty for a session played as one drill).
 */
export function sessionCsvRows(
  r: SessionRecord,
  names: CallNameOptions = {},
  columns: CsvColumns = csvColumnsFor([r]),
): string[] {
  const set = sessionSet(r);
  const round = set?.round;
  const goal = sessionGoal(r);
  const partColumn = columns.parts;
  const focus = [
    ...(columns.focus ? [r.focusDropped ? 'yes' : ''] : []),
    ...(columns.sets ? (set ? [set.target, set.done ? 'yes' : 'no'] : ['', '']) : []),
    ...(columns.rounds ? [round ? `${round.set} of ${round.sets}` : ''] : []),
    ...(columns.streaks ? [r.bestStreak || ''] : []),
    ...(columns.goals ? (goal ? [goal.target, goal.reached ? 'yes' : 'no'] : ['', '']) : []),
    ...(columns.resumed ? [r.resumed || ''] : []),
    ...(columns.resumed && columns.away
      ? [r.resumed && r.awayMs !== undefined ? minutes(r.awayMs) : '']
      : []),
  ];
  const parts = r.parts && r.parts.length > 1 ? r.parts : null;
  if (!parts) {
    const cells = [...rowCells(r.startedAt, r, names), ...focus];
    return [joinRow(partColumn ? [...cells, ''] : cells)];
  }
  return parts.map((p, i) => {
    const cells = [...rowCells(r.startedAt, p, names), ...focus];
    return joinRow(partColumn ? [...cells, `${i + 1} of ${parts.length}`] : cells);
  });
}

/**
 * The whole history as CSV (header + a row per session, or per part of a
 * mixed one, newest session first, CRLF lines), with the name columns when
 * calls are named by rotation, the "Dropped calls more often" column when a
 * session leaned towards them, the set columns when a session was a toss set,
 * the "Round" column when one was a set of a round, "Best streak" when one
 * caught tosses in a row, the goal columns when one had a streak goal and the
 * "Part" column when a session is mixed.
 */
export function historyCsv(history: readonly SessionRecord[], names: CallNameOptions = {}): string {
  const columns = csvColumnsFor(history);
  const rows = [...history]
    .sort((a, b) => b.startedAt - a.startedAt)
    .flatMap((r) => sessionCsvRows(r, names, columns));
  const header = historyCsvHeader(names, columns);
  return [header.map(csvCell).join(','), ...rows].join('\r\n') + '\r\n';
}

/**
 * Title for the share sheet: "Guardrr history (12 sessions)", or with the
 * History filter's label: "Guardrr history: Quads 155 (4 sessions)".
 */
export function historyShareTitle(
  history: readonly SessionRecord[],
  filterLabel?: string | null,
): string {
  const n = history.length;
  const what = filterLabel ? `Guardrr history: ${filterLabel}` : 'Guardrr history';
  return `${what} (${n} ${n === 1 ? 'session' : 'sessions'})`;
}
