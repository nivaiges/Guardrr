/**
 * Filtering History by preset, so a performer can see the catch rate on one
 * drill ("Quads 155 only") instead of everything mixed together.
 *
 * Sessions are grouped by the preset name they were saved with (names at
 * save time, see `SessionRecord.preset`). Sessions without one — hand-tuned
 * settings, or saved before presets were recorded — share a "No preset"
 * group. Filters are plain string keys so the selection can live in UI state
 * and survive history changes: a key whose sessions are all gone resolves
 * back to "All".
 */

import { SessionPart, SessionRecord } from './history';

/*
 * Mixed sessions (see SessionRecord.parts) belong to every group one of
 * their drills belongs to, and a filter keeps only the matching drills: a
 * session that went from 140 to 155 BPM counts under both tempos, and
 * "155 BPM" shows just its 155 BPM tosses, drops and time.
 */

type Drill = Pick<SessionPart, 'bpm' | 'phraseLength' | 'preset'>;

/** The drills a session was played as: its parts, or the session itself. */
export function sessionDrills(record: SessionRecord): readonly Drill[] {
  return record.parts && record.parts.length > 0 ? record.parts : [record];
}

const addCounts = (into: Record<string, number>, from: Readonly<Record<string, number>>) => {
  for (const [k, n] of Object.entries(from)) into[k] = (into[k] ?? 0) + n;
  return into;
};

/**
 * The session narrowed to the drills `keep` accepts: the record itself when
 * it was one drill (or every drill matches), a record of just the matching
 * parts' tosses, drops and time (labelled with the last of them), or null
 * when nothing matches. The start time stays, so it is the same session.
 */
export function narrowSession(
  record: SessionRecord,
  keep: (drill: Drill) => boolean,
): SessionRecord | null {
  const parts = record.parts;
  if (!parts || parts.length === 0) return keep(record) ? record : null;
  const kept = parts.filter(keep);
  if (kept.length === 0) return null;
  if (kept.length === parts.length) return record;
  const last = kept[kept.length - 1];
  // The session's best streak (so its goal, too) may run across drills that aren't shown,
  // and its set (with its place in a round) counted the tosses of every drill.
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
    bpm: last.bpm,
    phraseLength: last.phraseLength,
    ...(last.preset ? { preset: last.preset } : {}),
    durationMs: kept.reduce((t, p) => t + p.durationMs, 0),
    tosses: kept.reduce((t, p) => t + p.tosses, 0),
    drops: kept.reduce((t, p) => t + p.drops, 0),
    timesCalled: kept.reduce((c, p) => addCounts(c, p.timesCalled), {}),
    timesDropped: kept.reduce((c, p) => addCounts(c, p.timesDropped), {}),
    ...(kept.length > 1 ? { parts: kept } : {}),
  };
}

/** The sessions (narrowed) with a drill in group `key` of `keyOf`. */
function narrowAll(
  history: readonly SessionRecord[],
  keyOf: (drill: Drill) => string,
  key: string,
): SessionRecord[] {
  return history
    .map((r) => narrowSession(r, (d) => keyOf(d) === key))
    .filter((r): r is SessionRecord => r !== null);
}

/** Each group key once per session (a session counts once in a group). */
function sessionKeys(record: SessionRecord, keyOf: (drill: Drill) => string): Set<string> {
  return new Set(sessionDrills(record).map(keyOf));
}

export const ALL_SESSIONS = 'all';
export const NO_PRESET = 'none';

export type HistoryFilterKey = string;

export interface HistoryFilter {
  key: HistoryFilterKey;
  /** "All", "Quads 155", "No preset" */
  label: string;
  /** Sessions this filter keeps. */
  sessions: number;
}

/** The filter key a session belongs to (besides "All"). */
export function sessionFilterKey(record: Pick<SessionRecord, 'preset'>): HistoryFilterKey {
  return record.preset ? `preset:${record.preset}` : NO_PRESET;
}

/**
 * The filters worth offering: "All", then each preset in the history (most
 * recently practiced first), then "No preset" when some sessions have none.
 * Empty when there is only one group — a filter would change nothing.
 */
export function historyFilters(history: readonly SessionRecord[]): HistoryFilter[] {
  const counts = new Map<HistoryFilterKey, number>();
  const newestFirst = [...history].sort((a, b) => b.startedAt - a.startedAt);
  for (const r of newestFirst) {
    for (const key of sessionKeys(r, sessionFilterKey)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  if (counts.size < 2) return [];
  const presets: HistoryFilter[] = [];
  for (const [key, sessions] of counts) {
    if (key !== NO_PRESET) presets.push({ key, label: key.slice('preset:'.length), sessions });
  }
  const none = counts.get(NO_PRESET);
  return [
    { key: ALL_SESSIONS, label: 'All', sessions: history.length },
    ...presets,
    ...(none ? [{ key: NO_PRESET, label: 'No preset', sessions: none }] : []),
  ];
}

/** The selected key if it still matches something on offer, else "All". */
export function resolveHistoryFilter(
  history: readonly SessionRecord[],
  key: HistoryFilterKey,
): HistoryFilterKey {
  if (key === ALL_SESSIONS) return key;
  return historyFilters(history).some((f) => f.key === key) ? key : ALL_SESSIONS;
}

/** The sessions a filter keeps (order unchanged). Unknown keys keep everything. */
export function filterHistory(
  history: readonly SessionRecord[],
  key: HistoryFilterKey,
): SessionRecord[] {
  const resolved = resolveHistoryFilter(history, key);
  if (resolved === ALL_SESSIONS) return [...history];
  return narrowAll(history, sessionFilterKey, resolved);
}

/** The label of a filter key ("Quads 155", "No preset"), or null for "All". */
export function historyFilterLabel(key: HistoryFilterKey): string | null {
  if (key === ALL_SESSIONS) return null;
  if (key === NO_PRESET) return 'No preset';
  return key.startsWith('preset:') ? key.slice('preset:'.length) : null;
}

/** Longest stored filter key accepted (preset names are far shorter). */
const MAX_FILTER_KEY_LENGTH = 80;

/**
 * A filter key read back from storage, or "All" when it isn't one. The key
 * is kept even when no session matches it today: History loads after the
 * settings, and `resolveHistoryFilter` already shows All until it matches.
 */
export function parseHistoryFilterKey(raw: unknown): HistoryFilterKey {
  if (raw === ALL_SESSIONS || raw === NO_PRESET) return raw;
  if (
    typeof raw === 'string' &&
    raw.length <= MAX_FILTER_KEY_LENGTH &&
    raw.startsWith('preset:') &&
    raw.slice('preset:'.length).trim().length > 0
  ) {
    return raw;
  }
  return ALL_SESSIONS;
}

/*
 * Tempo filter: a second, independent row of chips that narrows History to
 * one tempo (and phrase length), e.g. "only my 120 BPM sessions". It is
 * applied after the preset filter, and offered only when the sessions left
 * span two or more tempos — inside one preset there's usually just one.
 */

export const ALL_TEMPOS = 'all';

/**
 * Tempos of one phrase length this close together share a chip: a chip
 * spans at most this many BPM above its slowest tempo ("150–154 BPM").
 * Nudging the tempo a step or two (or tap tempo landing on 153, then 155)
 * is the same drill, and one chip per step cluttered the row.
 */
export const TEMPO_GROUP_SPAN_BPM = 4;

/** The tempo filter key a session belongs to on its own: "tempo:155/16". */
export function sessionTempoKey(
  record: Pick<SessionRecord, 'bpm' | 'phraseLength'>,
): HistoryFilterKey {
  return `tempo:${record.bpm}/${record.phraseLength}`;
}

/** A tempo range of one phrase length: a single tempo when lo === hi. */
interface TempoRange {
  lo: number;
  hi: number;
  phraseLength: number;
}

/** The key of a tempo range: "tempo:155/16", or "tempo:150-154/16" for a group. */
function tempoRangeKey({ lo, hi, phraseLength }: TempoRange): HistoryFilterKey {
  return lo === hi ? `tempo:${lo}/${phraseLength}` : `tempo:${lo}-${hi}/${phraseLength}`;
}

function parseTempoKey(key: string): TempoRange | null {
  const m = /^tempo:(\d{1,3})(?:-(\d{1,3}))?\/(\d{1,3})$/.exec(key);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] === undefined ? lo : Number(m[2]);
  const phraseLength = Number(m[3]);
  return lo > 0 && hi >= lo && phraseLength > 0 ? { lo, hi, phraseLength } : null;
}

const inRange = (r: TempoRange, d: Pick<Drill, 'bpm' | 'phraseLength'>) =>
  d.phraseLength === r.phraseLength && d.bpm >= r.lo && d.bpm <= r.hi;

/** "155", or "150–154" for a group. */
const bpmText = ({ lo, hi }: TempoRange) => (lo === hi ? `${lo}` : `${lo}–${hi}`);

/**
 * "155 BPM", or "155 BPM · 8" when the sessions use more than one phrase
 * length (so two chips never read the same).
 */
function tempoLabel(range: TempoRange, showPhrase: boolean): string {
  const bpm = `${bpmText(range)} BPM`;
  return showPhrase ? `${bpm} · ${range.phraseLength}` : bpm;
}

/**
 * The tempo groups in some sessions, slowest first (same tempo: shorter
 * phrase first). Per phrase length, tempos are grouped from the slowest up:
 * a group takes every tempo within TEMPO_GROUP_SPAN_BPM of its first, and
 * is labelled by the tempos actually played (150 and 153 → "150–153").
 */
function tempoGroups(history: readonly SessionRecord[]): TempoRange[] {
  const byPhrase = new Map<number, Set<number>>();
  for (const r of history) {
    for (const d of sessionDrills(r)) {
      const bpms = byPhrase.get(d.phraseLength) ?? new Set<number>();
      bpms.add(d.bpm);
      byPhrase.set(d.phraseLength, bpms);
    }
  }
  const groups: TempoRange[] = [];
  for (const [phraseLength, bpms] of byPhrase) {
    let group: TempoRange | null = null;
    for (const bpm of [...bpms].sort((a, b) => a - b)) {
      if (group && bpm - group.lo <= TEMPO_GROUP_SPAN_BPM) {
        group.hi = bpm;
      } else {
        group = { lo: bpm, hi: bpm, phraseLength };
        groups.push(group);
      }
    }
  }
  return groups.sort((a, b) => a.lo - b.lo || a.phraseLength - b.phraseLength);
}

/**
 * The tempo filters worth offering for some sessions: "All tempos", then
 * each tempo or group of close tempos (slowest first; same tempo: shorter
 * phrase first). Empty when the sessions fall in one group.
 */
export function tempoFilters(history: readonly SessionRecord[]): HistoryFilter[] {
  const groups = tempoGroups(history);
  if (groups.length < 2) return [];
  const showPhrase = new Set(groups.map((g) => g.phraseLength)).size > 1;
  const tempos = groups.map((g) => ({
    key: tempoRangeKey(g),
    label: tempoLabel(g, showPhrase),
    sessions: history.filter((r) => sessionDrills(r).some((d) => inRange(g, d))).length,
  }));
  return [{ key: ALL_TEMPOS, label: 'All tempos', sessions: history.length }, ...tempos];
}

/**
 * The tempo filter on offer that a key stands for: the key itself, or —
 * when the groups have moved (a session saved at 152 joined 150 and 155
 * into "150–154", or deleting one split a group) — the first group of the
 * same phrase length that overlaps it. "All tempos" when none does, or the
 * sessions fall in one group.
 */
export function resolveTempoFilter(
  history: readonly SessionRecord[],
  key: HistoryFilterKey,
): HistoryFilterKey {
  if (key === ALL_TEMPOS) return key;
  const wanted = parseTempoKey(key);
  if (!wanted) return ALL_TEMPOS;
  const groups = tempoGroups(history);
  if (groups.length < 2) return ALL_TEMPOS;
  const match = groups.find(
    (g) => g.phraseLength === wanted.phraseLength && g.lo <= wanted.hi && g.hi >= wanted.lo,
  );
  return match ? tempoRangeKey(match) : ALL_TEMPOS;
}

/** The sessions a tempo key keeps (order unchanged); unknown keys keep everything. */
export function filterByTempo(
  history: readonly SessionRecord[],
  key: HistoryFilterKey,
): SessionRecord[] {
  const range = parseTempoKey(resolveTempoFilter(history, key));
  if (!range) return [...history];
  return history
    .map((r) => narrowSession(r, (d) => inRange(range, d)))
    .filter((r): r is SessionRecord => r !== null);
}

/**
 * The label of a tempo key ("120 BPM · 16 counts", "150–154 BPM · 16
 * counts"), or null for "All tempos". Spelled out in full: it names a
 * shared CSV or a screen-reader summary, where there are no other chips to
 * compare with.
 */
export function tempoFilterLabel(key: HistoryFilterKey): string | null {
  const t = parseTempoKey(key);
  return t ? `${bpmText(t)} BPM · ${t.phraseLength} counts` : null;
}

/** Both filters' labels joined ("Quads 155 · 155 BPM · 16 counts"), or null when neither is set. */
export function combinedFilterLabel(
  presetKey: HistoryFilterKey,
  tempoKey: HistoryFilterKey,
): string | null {
  const parts = [historyFilterLabel(presetKey), tempoFilterLabel(tempoKey)].filter(
    (p): p is string => p !== null,
  );
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** A tempo key read back from storage, or "All tempos" when it isn't one. */
export function parseTempoFilterKey(raw: unknown): HistoryFilterKey {
  return typeof raw === 'string' && parseTempoKey(raw) ? raw : ALL_TEMPOS;
}
