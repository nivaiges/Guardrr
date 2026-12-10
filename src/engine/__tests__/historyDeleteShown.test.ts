import {
  HistoryState,
  SessionPart,
  SessionRecord,
  deleteShownFromHistory,
  filteredDeletionMessage,
  restoreToHistory,
  saveToHistory,
} from '../history';
import { filterByTempo, filterHistory, historyFilters } from '../historyFilter';

const STARTED = new Date(2026, 11, 10, 17, 5).getTime();

function part(bpm: number, tosses: number, drops: number, preset?: string): SessionPart {
  return {
    bpm,
    phraseLength: 16,
    ...(preset ? { preset } : {}),
    durationMs: tosses * 6000,
    tosses,
    drops,
    timesCalled: { '5': tosses },
    timesDropped: drops ? { '5': drops } : {},
  };
}

/** Warmed up at 140, then Quads 155; stopped on Quads 155. */
function mixed(startedAt = STARTED): SessionRecord {
  const parts = [part(140, 4, 1), part(155, 6, 2, 'Quads 155')];
  return {
    startedAt,
    durationMs: parts.reduce((t, p) => t + p.durationMs, 0),
    bpm: 155,
    phraseLength: 16,
    preset: 'Quads 155',
    tosses: 10,
    drops: 3,
    timesCalled: { '5': 10 },
    timesDropped: { '5': 3 },
    parts,
  };
}

function single(startedAt: number, bpm: number, preset?: string): SessionRecord {
  return {
    startedAt,
    durationMs: 60_000,
    bpm,
    phraseLength: 16,
    ...(preset ? { preset } : {}),
    tosses: 4,
    drops: 0,
    timesCalled: { '5': 4 },
    timesDropped: {},
  };
}

const state = (...sessions: SessionRecord[]): HistoryState => ({ sessions, deleted: [] });

const quads155 = (s: HistoryState) => filterHistory(s.sessions, 'preset:Quads 155');

describe('deleteShownFromHistory', () => {
  const quadsOnly = single(STARTED - 3_000_000, 155, 'Quads 155');
  const slow = single(STARTED - 6_000_000, 120);
  const start = state(mixed(), quadsOnly, slow);

  it('deletes the whole sessions shown and only the shown part of a mixed one', () => {
    const shown = quads155(start);
    expect(shown.map((r) => r.startedAt)).toEqual([STARTED, quadsOnly.startedAt]);
    const { state: next, removed } = deleteShownFromHistory(start, shown);

    expect(next.sessions.map((r) => r.startedAt)).toEqual([STARTED, slow.startedAt]);
    // The warm-up is left, as an ordinary one-drill session.
    expect(next.sessions[0]).toMatchObject({ bpm: 140, tosses: 4, drops: 1 });
    expect(next.sessions[0].parts).toBeUndefined();
    expect(next.sessions[0].preset).toBeUndefined();
    expect(next.deleted).toEqual([quadsOnly.startedAt]);
    expect(next.trimmed?.map((t) => t.startedAt)).toEqual([STARTED]);
    // Undo gets the sessions as they were.
    expect(removed).toEqual([mixed(), quadsOnly]);
  });

  it('leaves nothing under the filter afterwards (its chip goes away)', () => {
    const { state: next } = deleteShownFromHistory(start, quads155(start));
    expect(next.sessions.some((r) => r.preset === 'Quads 155')).toBe(false);
    expect(historyFilters(next.sessions).map((f) => f.key)).not.toContain('preset:Quads 155');
  });

  it('is undone in one go', () => {
    const { state: next, removed } = deleteShownFromHistory(start, quads155(start));
    const back = restoreToHistory(next, removed);
    expect(back.sessions).toEqual(start.sessions);
    expect(back.deleted).toEqual([]);
    expect(back.trimmed).toBeUndefined();
  });

  it('deletes a mixed session whole when the filter shows all of it', () => {
    const shown = filterByTempo(start.sessions, 'all');
    const { state: next, removed } = deleteShownFromHistory(start, shown);
    expect(next.sessions).toEqual([]);
    expect(next.trimmed).toBeUndefined();
    expect(removed).toHaveLength(3);
  });

  it('keeps a late re-save without the deleted part, and drops a deleted session', () => {
    const { state: next } = deleteShownFromHistory(start, quads155(start));
    const resaved = saveToHistory(saveToHistory(next, mixed()), quadsOnly);
    expect(resaved.sessions.map((r) => [r.startedAt, r.bpm])).toEqual([
      [STARTED, 140],
      [slow.startedAt, 120],
    ]);
  });

  it('skips shown sessions that are no longer in the history', () => {
    const { state: next, removed } = deleteShownFromHistory(start, [single(42, 100)]);
    expect(next).toBe(start);
    expect(removed).toEqual([]);
  });
});

describe('filteredDeletionMessage', () => {
  it('names the count and the filter', () => {
    expect(filteredDeletionMessage(3, 'Quads 155 · 155 BPM')).toBe(
      'Deleted 3 sessions (Quads 155 · 155 BPM)',
    );
    expect(filteredDeletionMessage(1, '155 BPM')).toBe('Deleted 1 session (155 BPM)');
  });
});
