import {
  FOCUS_ROW_LABEL,
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  focusSessionsLabel,
  parseStoredHistory,
  serializeHistory,
  sessionRecord,
  summarizeHistory,
} from '../history';
import { narrowSession } from '../historyFilter';
import { callDetail } from '../historyTrend';
import { EMPTY_STATS, SessionStats } from '../stats';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 18, 18, 0).getTime();

function record(startedAt: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    startedAt,
    durationMs: 120_000,
    bpm: 155,
    phraseLength: 16,
    tosses: 12,
    drops: 3,
    timesCalled: { '5': 12 },
    timesDropped: { '5': 3 },
    ...overrides,
  };
}

const stats: SessionStats = {
  ...EMPTY_STATS,
  startedAtMs: 0,
  lastCueAtMs: 60_000,
  tosses: 4,
  catches: 4,
  timesCalled: { '5': 4 },
};
const context = { startedAt: 1, bpm: 155, phraseLength: 16 };

describe('"dropped calls more often" in History', () => {
  it('is saved with the session only when it was on', () => {
    expect(sessionRecord(stats, { ...context, focusDropped: true })).toMatchObject({
      focusDropped: true,
    });
    for (const focusDropped of [false, undefined])
      expect(sessionRecord(stats, { ...context, focusDropped })).not.toHaveProperty('focusDropped');
  });

  it('survives storage, and only a stored true is read as on', () => {
    const saved = [record(2 * DAY, { focusDropped: true }), record(DAY)];
    expect(parseStoredHistory(serializeHistory(saved))).toEqual(saved);
    for (const raw of ['yes', 1, false, null]) {
      const json = JSON.stringify({
        version: 1,
        sessions: [{ ...record(DAY), focusDropped: raw }],
      });
      expect(parseStoredHistory(json)[0]).not.toHaveProperty('focusDropped');
    }
  });

  it('marks the rows and counts the sessions in the summary', () => {
    const history = [
      record(NOW - 1_000, { focusDropped: true }),
      record(NOW - DAY),
      record(NOW - 2 * DAY, { focusDropped: true }),
    ];
    const summary = summarizeHistory(history, NOW);
    expect(summary.rows.map((r) => r.focusDropped)).toEqual([true, false, true]);
    expect(summary.focus).toEqual({ focused: 2, sessions: 3 });
    expect(focusSessionsLabel(summary.focus!)).toBe('Dropped calls more often in 2 of 3 sessions');
    expect(focusSessionsLabel({ focused: 1, sessions: 1 })).toBe(
      'Dropped calls more often in 1 of 1 session',
    );
    expect(FOCUS_ROW_LABEL).toBe('Dropped calls more often');
  });

  it('leaves older histories as they were: no summary line', () => {
    expect(summarizeHistory([record(NOW - DAY)], NOW).focus).toBeNull();
    expect(summarizeHistory([], NOW).focus).toBeNull();
  });

  it('applies to every drill of a mixed session, so a filter keeps it', () => {
    const part = (bpm: number): SessionPart => ({
      bpm,
      phraseLength: 16,
      durationMs: 60_000,
      tosses: 6,
      drops: 1,
      timesCalled: { '5': 6 },
      timesDropped: { '5': 1 },
    });
    const mixed = record(DAY, {
      focusDropped: true,
      tosses: 12,
      drops: 2,
      timesDropped: { '5': 2 },
      parts: [part(140), part(155)],
    });
    expect(narrowSession(mixed, (d) => d.bpm === 155)).toMatchObject({
      focusDropped: true,
      tosses: 6,
    });
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, DAY, [
      { bpm: 140, phraseLength: 16 },
    ]);
    expect(state.sessions[0]).toMatchObject({ focusDropped: true, tosses: 6 });
  });

  it("marks the sessions in a call's detail, for the screen reader too", () => {
    const detail = callDetail(
      [record(NOW - 1_000, { focusDropped: true, preset: 'Quads 155' }), record(NOW - DAY)],
      5,
      NOW,
    )!;
    expect(detail.rows.map((r) => r.focusDropped)).toEqual([true, false]);
    expect(detail.rows[0].accessibilityLabel).toMatch(
      /^Today .*, Quads 155, 155 BPM, dropped calls more often: caught 9 of 12, 75%$/,
    );
    expect(detail.rows[1].accessibilityLabel).not.toContain('more often');
  });
});
