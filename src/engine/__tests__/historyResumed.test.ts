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
import { EMPTY_STATS, SessionStats, resumeStats } from '../stats';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 29, 18, 0).getTime();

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

describe('resumes counted in the stats', () => {
  it('counts each Resume, and not a restart that never stopped', () => {
    expect(stats.resumes).toBeUndefined();
    const once = resumeStats(stats);
    expect(once.resumes).toBe(1);
    expect(resumeStats(once).resumes).toBe(2);
    // Start changes now banks the time like a Resume but isn't one.
    const changed = resumeStats(once, { resumed: false });
    expect(changed.resumes).toBe(1);
    expect(changed.earlierMs).toBe(60_000);
    expect(resumeStats(stats, { resumed: false })).not.toHaveProperty('resumes');
  });
});

describe('"resumed" in History', () => {
  it('is saved with the session only once it was resumed', () => {
    expect(sessionRecord(resumeStats(stats), context)).toMatchObject({ resumed: 1 });
    expect(sessionRecord(resumeStats(resumeStats(stats)), context)).toMatchObject({ resumed: 2 });
    expect(sessionRecord(stats, context)).not.toHaveProperty('resumed');
    expect(sessionRecord({ ...stats, resumes: 0 }, context)).not.toHaveProperty('resumed');
  });

  it('survives storage, and unreadable counts are dropped without the session', () => {
    const saved = [record(2 * DAY, { resumed: 2 }), record(DAY)];
    expect(parseStoredHistory(serializeHistory(saved))).toEqual(saved);
    for (const raw of [0, -1, 1.5, '2', true, null, 5000]) {
      const json = JSON.stringify({ version: 1, sessions: [{ ...record(DAY), resumed: raw }] });
      const [read] = parseStoredHistory(json);
      expect(read).toMatchObject({ tosses: 12 });
      expect(read).not.toHaveProperty('resumed');
    }
  });

  it('marks only the resumed rows', () => {
    const summary = summarizeHistory(
      [
        record(NOW - 1_000, { resumed: 1 }),
        record(NOW - DAY),
        record(NOW - 2 * DAY, { resumed: 3 }),
      ],
      NOW,
    );
    expect(summary.rows.map((r) => r.resumed)).toEqual([1, undefined, 3]);
    expect(summary.rows[1]).not.toHaveProperty('resumed');
  });

  it('reads "Resumed" once and with a count past that', () => {
    expect(sessionResumedLabel(1)).toBe('Resumed');
    expect(sessionResumedLabel(2)).toBe('Resumed 2×');
    expect(sessionResumedSpoken(1)).toBe('resumed once');
    expect(sessionResumedSpoken(3)).toBe('resumed 3 times');
  });

  it('stays with a mixed session when a filter or a deletion narrows it', () => {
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
      resumed: 1,
      tosses: 12,
      drops: 2,
      timesDropped: { '5': 2 },
      parts: [part(140), part(155)],
    });
    expect(narrowSession(mixed, (d) => d.bpm === 155)).toMatchObject({ resumed: 1, tosses: 6 });
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, DAY, [
      { bpm: 140, phraseLength: 16 },
    ]);
    expect(state.sessions[0]).toMatchObject({ resumed: 1, tosses: 6 });
  });
});
