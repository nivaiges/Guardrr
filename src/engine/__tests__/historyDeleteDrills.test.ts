import {
  HistoryState,
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  deleteFromHistory,
  deletionMessage,
  drillsLabel,
  restoreToHistory,
  saveToHistory,
  withoutDrills,
} from '../history';
import { filterByTempo, narrowSession, sessionDrills } from '../historyFilter';

const NOW = new Date(2026, 11, 9, 18, 30).getTime(); // Dec 9 2026, 6:30 PM local
const STARTED = new Date(2026, 11, 9, 17, 5).getTime();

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

/** Warmed up at 140, then Quads 155, then a cool-down at 120; stopped at 120. */
function mixed(startedAt = STARTED, extraTosses = 0): SessionRecord {
  const parts = [part(140, 4, 1), part(155, 6, 2, 'Quads 155'), part(120, 2 + extraTosses, 0)];
  return {
    startedAt,
    durationMs: parts.reduce((t, p) => t + p.durationMs, 0),
    bpm: 120,
    phraseLength: 16,
    tosses: 12 + extraTosses,
    drops: 3,
    timesCalled: { '5': 12 + extraTosses },
    timesDropped: { '5': 3 },
    parts,
  };
}

const single: SessionRecord = {
  startedAt: 100,
  durationMs: 60_000,
  bpm: 155,
  phraseLength: 16,
  tosses: 4,
  drops: 0,
  timesCalled: { '5': 4 },
  timesDropped: {},
};

const fast = { bpm: 155, phraseLength: 16, preset: 'Quads 155' };
const cool = { bpm: 120, phraseLength: 16 };

const state = (...sessions: SessionRecord[]): HistoryState => ({ sessions, deleted: [] });

describe('withoutDrills', () => {
  it('keeps the totals of the parts left and the drill at Stop', () => {
    const left = withoutDrills(mixed(), [fast]);
    expect(left).toMatchObject({
      startedAt: STARTED,
      bpm: 120,
      tosses: 6,
      drops: 1,
      durationMs: 36_000,
      timesCalled: { '5': 6 },
      timesDropped: { '5': 1 },
    });
    expect(left?.preset).toBeUndefined();
    expect(left?.parts?.map((p) => p.bpm)).toEqual([140, 120]);
  });

  it('relabels with the last part left when the drill at Stop goes', () => {
    const left = withoutDrills(mixed(), [cool, { bpm: 140, phraseLength: 16 }]);
    expect(left).toMatchObject({ bpm: 155, preset: 'Quads 155', tosses: 6, drops: 2 });
    // One drill left: an ordinary one-drill session again.
    expect(left?.parts).toBeUndefined();
  });

  it('is the same record when none of the drills are in it', () => {
    const record = mixed();
    expect(withoutDrills(record, [{ bpm: 99, phraseLength: 16 }])).toBe(record);
    // A preset and the same tempo hand-tuned are different drills.
    expect(withoutDrills(record, [{ bpm: 155, phraseLength: 16 }])).toBe(record);
  });

  it('is null when nothing is left, or for a one-drill session that matches', () => {
    expect(withoutDrills(mixed(), sessionDrills(mixed()))).toBeNull();
    expect(withoutDrills(single, [{ bpm: 155, phraseLength: 16 }])).toBeNull();
    expect(withoutDrills(single, [fast])).toBe(single);
  });
});

describe('deleteDrillsFromHistory', () => {
  it('takes one part out of a mixed session and returns the whole session for Undo', () => {
    const before = state(mixed(), single);
    const { state: after, removed } = deleteDrillsFromHistory(before, STARTED, [fast]);
    expect(removed).toEqual([mixed()]);
    expect(after.sessions.map((r) => r.tosses)).toEqual([6, 4]);
    expect(after.deleted).toEqual([]);
    // The 155 BPM chip no longer finds this session.
    expect(filterByTempo(after.sessions, 'tempo:155/16').map((r) => r.startedAt)).toEqual([100]);
  });

  it('deletes the whole session when every part goes', () => {
    const before = state(mixed(), single);
    const { state: after, removed } = deleteDrillsFromHistory(
      before,
      STARTED,
      sessionDrills(mixed()),
    );
    expect(after.sessions).toEqual([single]);
    expect(after.deleted).toEqual([STARTED]);
    expect(removed).toEqual([mixed()]);
  });

  it('is a no-op for an unknown session or drills it never played', () => {
    const before = state(mixed());
    expect(deleteDrillsFromHistory(before, 1, [fast])).toEqual({ state: before, removed: [] });
    expect(deleteDrillsFromHistory(before, STARTED, [{ bpm: 99, phraseLength: 16 }])).toEqual({
      state: before,
      removed: [],
    });
  });

  it('deletes exactly what a filtered row shows', () => {
    const shown = narrowSession(mixed(), (d) => d.bpm >= 140);
    expect(shown?.tosses).toBe(10);
    const { state: after } = deleteDrillsFromHistory(
      state(mixed()),
      STARTED,
      sessionDrills(shown as SessionRecord),
    );
    expect(after.sessions[0]).toMatchObject({ bpm: 120, tosses: 2, drops: 0 });
  });
});

describe('Undo and re-saves after deleting a part', () => {
  it('Undo puts the whole session back', () => {
    const { state: after, removed } = deleteDrillsFromHistory(state(mixed()), STARTED, [fast]);
    const back = restoreToHistory(after, removed);
    expect(back.sessions).toEqual([mixed()]);
    expect(back.trimmed).toBeUndefined();
    // Saved again later: whole again.
    expect(saveToHistory(back, mixed(STARTED, 1)).sessions[0].tosses).toBe(13);
  });

  it('a late re-save (a Drop after Stop) stays without the deleted part', () => {
    const { state: after, removed } = deleteDrillsFromHistory(state(mixed()), STARTED, [fast]);
    const resaved = saveToHistory(after, mixed(STARTED, 1));
    expect(resaved.sessions[0]).toMatchObject({ tosses: 7, bpm: 120 });
    // Undo brings back the newest whole copy, not the one deleted from.
    expect(restoreToHistory(resaved, removed).sessions[0].tosses).toBe(13);
  });

  it('a re-save is ignored when the deleted part is all that is left of it', () => {
    const { state: after } = deleteDrillsFromHistory(state(mixed()), STARTED, [fast]);
    const onlyFast: SessionRecord = { ...single, startedAt: STARTED, preset: 'Quads 155' };
    expect(saveToHistory(after, onlyFast)).toBe(after);
  });

  it('undoes the second of two part deletes only', () => {
    const first = deleteDrillsFromHistory(state(mixed()), STARTED, [fast]);
    const second = deleteDrillsFromHistory(first.state, STARTED, [cool]);
    expect(second.state.sessions[0]).toMatchObject({ bpm: 140, tosses: 4 });
    const back = restoreToHistory(second.state, second.removed);
    expect(back.sessions[0].parts?.map((p) => p.bpm)).toEqual([140, 120]);
    expect(back.sessions[0].tosses).toBe(6);
    expect(back.trimmed?.[0].drills).toMatchObject([fast]);
  });

  it('a whole delete after a part delete restores the part-deleted session', () => {
    const first = deleteDrillsFromHistory(state(mixed()), STARTED, [fast]);
    const whole = deleteFromHistory(first.state, [STARTED]);
    const back = restoreToHistory(whole.state, whole.removed);
    expect(back.sessions[0].tosses).toBe(6);
    // …and still keeps re-saves without the 155 BPM part.
    expect(saveToHistory(back, mixed(STARTED, 1)).sessions[0].tosses).toBe(7);
  });
});

describe('deletion messages for parts', () => {
  it('names the drills taken out', () => {
    expect(deletionMessage([mixed()], NOW, [fast])).toBe(
      'Deleted Quads 155 · 155 BPM from Today 5:05 PM',
    );
    expect(deletionMessage([mixed()], NOW, [cool])).toBe(
      'Deleted 120 BPM · 16 counts from Today 5:05 PM',
    );
    expect(deletionMessage([mixed()], NOW)).toBe('Deleted Today 5:05 PM');
  });

  it('labels several drills like a mixed row', () => {
    expect(drillsLabel([{ bpm: 140, phraseLength: 16 }, cool])).toBe('140 → 120 BPM · 16 counts');
  });
});
