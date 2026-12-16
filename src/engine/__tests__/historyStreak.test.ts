import {
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  parseStoredHistory,
  restoreToHistory,
  saveToHistory,
  serializeHistory,
  sessionRecord,
  summarizeHistory,
} from '../history';
import { filterByTempo, narrowSession } from '../historyFilter';
import { EMPTY_STATS, SessionStats } from '../stats';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 14, 18, 0).getTime();

function record(startedAt: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    startedAt,
    durationMs: 120_000,
    bpm: 155,
    phraseLength: 16,
    tosses: 10,
    drops: 2,
    timesCalled: { '5': 10 },
    timesDropped: { '5': 2 },
    ...overrides,
  };
}

describe('best streak in History', () => {
  const stats: SessionStats = {
    ...EMPTY_STATS,
    startedAtMs: 0,
    lastCueAtMs: 60_000,
    tosses: 10,
    catches: 10,
    recent: [{ phrase: 10, call: 5, caught: true }],
    timesCalled: { '5': 10 },
    drops: 2,
    timesDropped: { '5': 2 },
    droppedTosses: [3, 4],
  };

  it('is saved with the session', () => {
    expect(sessionRecord(stats, { startedAt: 1, bpm: 155, phraseLength: 16 })).toMatchObject({
      bestStreak: 6,
    });
  });

  it('is left out when nothing was caught in a row', () => {
    const allDropped: SessionStats = {
      ...stats,
      tosses: 2,
      drops: 2,
      timesCalled: { '5': 2 },
      timesDropped: { '5': 2 },
      droppedTosses: [1, 2],
    };
    const saved = sessionRecord(allDropped, { startedAt: 1, bpm: 155, phraseLength: 16 });
    expect(saved).not.toHaveProperty('bestStreak');
  });

  it('survives storage, and a streak that cannot be right is dropped (not the session)', () => {
    const good = record(3 * DAY, { bestStreak: 6 });
    const tooLong = record(2 * DAY, { bestStreak: 9 }); // 10 tosses, 2 dropped: at most 8
    const notANumber = { ...record(DAY), bestStreak: 'six' } as unknown as SessionRecord;
    const parsed = parseStoredHistory(serializeHistory([good, tooLong, notANumber]));
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual(good);
    expect(parsed[1]).not.toHaveProperty('bestStreak');
    expect(parsed[2]).not.toHaveProperty('bestStreak');
  });

  it('older sessions without a streak still read', () => {
    const parsed = parseStoredHistory(serializeHistory([record(DAY)]));
    expect(parsed[0]).not.toHaveProperty('bestStreak');
    expect(summarizeHistory(parsed, NOW).bestStreak).toBeNull();
  });

  it('the History summary names the best streak and when (earliest on a tie)', () => {
    const history = [
      record(NOW - 1000, { bestStreak: 5 }),
      record(NOW - DAY, { bestStreak: 8 }),
      record(NOW - 2 * DAY, { bestStreak: 8 }),
      record(NOW - 3 * DAY),
    ];
    const best = summarizeHistory(history, NOW).bestStreak;
    expect(best).toMatchObject({ streak: 8, startedAt: NOW - 2 * DAY });
    expect(best?.date).toMatch(/^Dec 12 /);
  });

  const part = (bpm: number, tosses: number): SessionPart => ({
    bpm,
    phraseLength: 16,
    durationMs: 60_000,
    tosses,
    drops: 1,
    timesCalled: { '5': tosses },
    timesDropped: { '5': 1 },
  });
  const mixed = record(NOW, { bestStreak: 7, parts: [part(140, 4), part(155, 6)] });

  it('a session narrowed to some of its drills loses its streak', () => {
    const narrowed = narrowSession(mixed, (d) => d.bpm === 155);
    expect(narrowed).not.toHaveProperty('bestStreak');
    expect(narrowSession(mixed, () => true)).toHaveProperty('bestStreak', 7);
    const [shown] = filterByTempo([mixed], 'tempo:155/16');
    expect(shown).not.toHaveProperty('bestStreak');
  });

  it('deleting one drill of a session drops its streak too; Undo brings it back', () => {
    const before = { sessions: [mixed], deleted: [] };
    const { state, removed } = deleteDrillsFromHistory(before, NOW, [
      { bpm: 155, phraseLength: 16 },
    ]);
    // 4 tosses left, 1 dropped: "7 in a row" can't be theirs.
    expect(state.sessions[0]).toMatchObject({ bpm: 140, tosses: 4 });
    expect(state.sessions[0]).not.toHaveProperty('bestStreak');
    expect(summarizeHistory(state.sessions, NOW).bestStreak).toBeNull();
    // A late re-save (a Drop after Stop) doesn't sneak it back in.
    const resaved = saveToHistory(state, { ...mixed, bestStreak: 6 });
    expect(resaved.sessions[0]).not.toHaveProperty('bestStreak');
    expect(restoreToHistory(state, removed).sessions[0]).toEqual(mixed);
  });
});
