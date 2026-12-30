import {
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  parseStoredHistory,
  serializeHistory,
  sessionRecord,
  sessionResumedLabel,
  sessionResumedSpoken,
  summarizeHistory,
} from '../history';
import { narrowSession } from '../historyFilter';
import {
  EMPTY_STATS,
  SessionStats,
  formatAway,
  formatAwaySpoken,
  resumeStats,
  statsDurationMs,
} from '../stats';

const DAY = 86_400_000;
const MIN = 60_000;
const NOW = new Date(2026, 11, 30, 18, 0).getTime();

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
  lastCueAtMs: MIN,
  tosses: 4,
  catches: 4,
  timesCalled: { '5': 4 },
};
const context = { startedAt: 1, bpm: 155, phraseLength: 16 };

describe('time away in the stats', () => {
  it('adds up the time away over every Resume, outside the practice time', () => {
    const once = resumeStats(stats, { awayMs: 90_000 });
    expect(once.awayMs).toBe(90_000);
    expect(statsDurationMs(once)).toBe(MIN);
    const twice = resumeStats({ ...once, startedAtMs: 0, lastCueAtMs: MIN }, { awayMs: 30_400 });
    expect(twice.awayMs).toBe(120_400);
    expect(twice.resumes).toBe(2);
  });

  it('is only counted for a real Resume, and ignores unreadable times', () => {
    expect(resumeStats(stats, { resumed: false, awayMs: 5_000 })).not.toHaveProperty('awayMs');
    expect(resumeStats(stats)).not.toHaveProperty('awayMs');
    for (const bad of [-1, NaN, Infinity]) {
      expect(resumeStats(stats, { awayMs: bad })).not.toHaveProperty('awayMs');
    }
    // A later Resume with an unreadable time keeps what was known.
    const known = resumeStats(stats, { awayMs: 10_000 });
    expect(resumeStats(known, { awayMs: -5 }).awayMs).toBe(10_000);
  });
});

describe('formatting the time away', () => {
  it('reads seconds under a minute, then minutes and hours', () => {
    expect(formatAway(0)).toBe('0 s');
    expect(formatAway(40_400)).toBe('40 s');
    expect(formatAway(59_400)).toBe('59 s');
    expect(formatAway(60_000)).toBe('1 min');
    expect(formatAway(6 * MIN + 20_000)).toBe('6 min');
    expect(formatAway(60 * MIN)).toBe('1 h');
    expect(formatAway(65 * MIN)).toBe('1 h 5 min');
    expect(formatAway(NaN)).toBe('0 s');
  });

  it('spells the units out for screen readers', () => {
    expect(formatAwaySpoken(1_000)).toBe('1 second');
    expect(formatAwaySpoken(40_000)).toBe('40 seconds');
    expect(formatAwaySpoken(MIN)).toBe('1 minute');
    expect(formatAwaySpoken(4 * MIN)).toBe('4 minutes');
    expect(formatAwaySpoken(61 * MIN)).toBe('1 hour 1 minute');
    expect(formatAwaySpoken(120 * MIN)).toBe('2 hours');
  });
});

describe('time away in History', () => {
  it('is saved with a resumed session, and not without a Resume', () => {
    expect(sessionRecord(resumeStats(stats, { awayMs: 4 * MIN }), context)).toMatchObject({
      resumed: 1,
      awayMs: 4 * MIN,
    });
    expect(sessionRecord(resumeStats(stats), context)).not.toHaveProperty('awayMs');
    // Without a resume count there is nothing to be away from.
    expect(sessionRecord({ ...stats, awayMs: 5_000 }, context)).not.toHaveProperty('awayMs');
  });

  it('survives storage; unreadable times are dropped and the session kept', () => {
    const saved = [record(2 * DAY, { resumed: 2, awayMs: 7 * MIN }), record(DAY, { resumed: 1 })];
    expect(parseStoredHistory(serializeHistory(saved))).toEqual(saved);
    for (const raw of [-1, '60000', null, true, 8 * DAY]) {
      const json = JSON.stringify({
        version: 1,
        sessions: [{ ...record(DAY), resumed: 1, awayMs: raw }],
      });
      const [read] = parseStoredHistory(json);
      expect(read).toMatchObject({ tosses: 12, resumed: 1 });
      expect(read).not.toHaveProperty('awayMs');
    }
    // A time away without a resume count isn't kept.
    const orphan = JSON.stringify({ version: 1, sessions: [{ ...record(DAY), awayMs: 5_000 }] });
    expect(parseStoredHistory(orphan)[0]).not.toHaveProperty('awayMs');
  });

  it('reaches the rows of resumed sessions only', () => {
    const summary = summarizeHistory(
      [record(NOW - 1_000, { resumed: 1, awayMs: 90_000 }), record(NOW - DAY, { resumed: 2 })],
      NOW,
    );
    expect(summary.rows[0]).toMatchObject({ resumed: 1, awayMs: 90_000 });
    expect(summary.rows[1]).not.toHaveProperty('awayMs');
  });

  it('reads the time away after the resume count', () => {
    expect(sessionResumedLabel(1, 4 * MIN)).toBe('Resumed · 4 min away');
    expect(sessionResumedLabel(2, 40_000)).toBe('Resumed 2× · 40 s away');
    expect(sessionResumedLabel(2)).toBe('Resumed 2×');
    expect(sessionResumedSpoken(1, 4 * MIN)).toBe('resumed once, 4 minutes away');
    expect(sessionResumedSpoken(3, 1_000)).toBe('resumed 3 times, 1 second away');
    expect(sessionResumedSpoken(1)).toBe('resumed once');
  });

  it('stays with a mixed session when a filter or a deletion narrows it', () => {
    const part = (bpm: number): SessionPart => ({
      bpm,
      phraseLength: 16,
      durationMs: MIN,
      tosses: 6,
      drops: 1,
      timesCalled: { '5': 6 },
      timesDropped: { '5': 1 },
    });
    const mixed = record(DAY, {
      resumed: 1,
      awayMs: 3 * MIN,
      drops: 2,
      timesDropped: { '5': 2 },
      parts: [part(140), part(155)],
    });
    expect(narrowSession(mixed, (d) => d.bpm === 155)).toMatchObject({ awayMs: 3 * MIN });
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, DAY, [
      { bpm: 140, phraseLength: 16 },
    ]);
    expect(state.sessions[0]).toMatchObject({ resumed: 1, awayMs: 3 * MIN });
  });
});
