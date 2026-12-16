import {
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  goalsReachedLabel,
  parseStoredHistory,
  serializeHistory,
  sessionGoal,
  sessionGoalLabel,
  sessionGoalSpoken,
  sessionRecord,
  summarizeHistory,
} from '../history';
import { narrowSession } from '../historyFilter';
import { EMPTY_STATS, SessionStats, toggleDrop } from '../stats';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 16, 18, 0).getTime();

function record(startedAt: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    startedAt,
    durationMs: 120_000,
    bpm: 155,
    phraseLength: 16,
    tosses: 12,
    drops: 1,
    timesCalled: { '5': 12 },
    timesDropped: { '5': 1 },
    ...overrides,
  };
}

/** Ten tosses, all caught. */
const tenCaught: SessionStats = {
  ...EMPTY_STATS,
  startedAtMs: 0,
  lastCueAtMs: 60_000,
  tosses: 10,
  catches: 10,
  recent: [{ phrase: 10, call: 5, caught: true }],
  timesCalled: { '5': 10 },
};
const context = { startedAt: 1, bpm: 155, phraseLength: 16 };

describe('streak goals in History', () => {
  it('are saved with the session, and only when there is one', () => {
    expect(sessionRecord(tenCaught, { ...context, goal: 10 })).toMatchObject({
      goal: 10,
      bestStreak: 10,
    });
    for (const goal of [0, null, undefined])
      expect(sessionRecord(tenCaught, { ...context, goal })).not.toHaveProperty('goal');
  });

  it('a drop marked after Stop takes the goal back, and Undo returns it', () => {
    const saved = (stats: SessionStats) =>
      sessionGoal(sessionRecord(stats, { ...context, goal: 10 })!);
    expect(saved(tenCaught)).toEqual({ target: 10, best: 10, reached: true });
    const dropped = toggleDrop(tenCaught);
    expect(saved(dropped)).toEqual({ target: 10, best: 9, reached: false });
    expect(saved(toggleDrop(dropped))?.reached).toBe(true);
  });

  it('read like the practice page, reached or not', () => {
    expect(sessionGoal({})).toBeNull();
    const passed = sessionGoal({ goal: 10, bestStreak: 14 })!;
    expect(sessionGoalLabel(passed)).toBe('✓ 10 in a row');
    expect(sessionGoalSpoken(passed)).toBe('streak goal of 10 reached');
    const short = sessionGoal({ goal: 10, bestStreak: 7 })!;
    expect(sessionGoalLabel(short)).toBe('7 of 10 in a row');
    expect(sessionGoalSpoken(short)).toBe('streak goal not reached, 7 of 10 in a row');
    // Nothing caught: no best streak is stored.
    expect(sessionGoalLabel(sessionGoal({ goal: 3 })!)).toBe('0 of 3 in a row');
  });

  it('the summary counts the sessions that had a goal', () => {
    const history = [
      record(NOW, { goal: 10, bestStreak: 11 }),
      record(NOW - DAY, { goal: 10, bestStreak: 6 }),
      record(NOW - 2 * DAY, { bestStreak: 11 }),
    ];
    const summary = summarizeHistory(history, NOW);
    expect(summary.goals).toEqual({ reached: 1, sessions: 2 });
    expect(summary.rows.map((r) => r.goal?.reached ?? null)).toEqual([true, false, null]);
    expect(goalsReachedLabel(summary.goals!)).toBe('Streak goal reached in 1 of 2 sessions');
    expect(goalsReachedLabel({ reached: 0, sessions: 1 })).toMatch(/0 of 1 session$/);
    expect(summarizeHistory(history.slice(2), NOW).goals).toBeNull();
  });

  it('survive storage; a goal that cannot be right is dropped, not the session', () => {
    const good = record(3 * DAY, { goal: 10, bestStreak: 11 });
    const bad = [0, -3, 2.5, 5000, 'ten', null].map(
      (goal, i) => ({ ...record(i + 1), goal }) as unknown as SessionRecord,
    );
    const parsed = parseStoredHistory(serializeHistory([good, ...bad]));
    expect(parsed).toHaveLength(7);
    expect(parsed[0]).toEqual(good);
    for (const r of parsed.slice(1)) expect(r).not.toHaveProperty('goal');
  });

  it('are left out when only part of a mixed session is shown or kept', () => {
    const part = (bpm: number): SessionPart => ({
      bpm,
      phraseLength: 16,
      durationMs: 60_000,
      tosses: 6,
      drops: 0,
      timesCalled: { '5': 6 },
      timesDropped: {},
    });
    const mixed = record(NOW, {
      drops: 0,
      timesDropped: {},
      goal: 10,
      bestStreak: 12,
      parts: [part(140), part(155)],
    });
    expect(narrowSession(mixed, (d) => d.bpm === 155)).not.toHaveProperty('goal');
    expect(narrowSession(mixed, () => true)).toHaveProperty('goal', 10);
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, NOW, [
      { bpm: 140, phraseLength: 16 },
    ]);
    expect(state.sessions[0]).toMatchObject({ bpm: 155, tosses: 6 });
    expect(state.sessions[0]).not.toHaveProperty('goal');
  });
});
