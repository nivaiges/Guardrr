import {
  SessionPart,
  SessionRecord,
  deleteDrillsFromHistory,
  parseStoredHistory,
  serializeHistory,
  sessionRecord,
  sessionSet,
  sessionSetLabel,
  sessionSetSpoken,
  setsFinishedLabel,
  summarizeHistory,
} from '../history';
import { narrowSession } from '../historyFilter';
import { EMPTY_STATS, SessionStats } from '../stats';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 20, 18, 0).getTime();

function record(startedAt: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    startedAt,
    durationMs: 120_000,
    bpm: 155,
    phraseLength: 16,
    tosses: 20,
    drops: 2,
    timesCalled: { '5': 20 },
    timesDropped: { '5': 2 },
    ...overrides,
  };
}

const stats: SessionStats = {
  ...EMPTY_STATS,
  startedAtMs: 0,
  lastCueAtMs: 60_000,
  tosses: 10,
  catches: 10,
  timesCalled: { '5': 10 },
};
const context = { startedAt: 1, bpm: 155, phraseLength: 16 };

describe('toss sets in History', () => {
  it('are saved with the session, and only when there is one', () => {
    expect(sessionRecord(stats, { ...context, set: 10 })).toMatchObject({ set: 10, tosses: 10 });
    for (const set of [0, null, undefined])
      expect(sessionRecord(stats, { ...context, set })).not.toHaveProperty('set');
  });

  it('survive storage; anything but a whole number of tosses is dropped', () => {
    const saved = [record(2 * DAY, { set: 20 }), record(DAY)];
    expect(parseStoredHistory(serializeHistory(saved))).toEqual(saved);
    for (const raw of ['20', 2.5, -10, 0, 5000, null, true]) {
      const json = JSON.stringify({ version: 1, sessions: [{ ...record(DAY), set: raw }] });
      expect(parseStoredHistory(json)[0]).not.toHaveProperty('set');
    }
  });

  it('read as finished once the tosses reach the set', () => {
    expect(sessionSet(record(DAY))).toBeNull();
    expect(sessionSet(record(DAY, { set: 20 }))).toEqual({ target: 20, tosses: 20, done: true });
    expect(sessionSet(record(DAY, { set: 30, tosses: 12 }))).toEqual({
      target: 30,
      tosses: 12,
      done: false,
    });
    // A set made shorter while practicing ends at the next downbeat: still finished.
    expect(sessionSet(record(DAY, { set: 10, tosses: 11 }))).toEqual({
      target: 10,
      tosses: 10,
      done: true,
    });
  });

  it('are worded as on the practice page, and for screen readers', () => {
    const done = { target: 20, tosses: 20, done: true };
    const early = { target: 30, tosses: 12, done: false };
    expect(sessionSetLabel(done)).toBe('✓ Set of 20');
    expect(sessionSetLabel(early)).toBe('Set: 12 of 30');
    expect(sessionSetSpoken(done)).toBe('set of 20 finished');
    expect(sessionSetSpoken(early)).toBe('set of 30 stopped after 12');
  });

  it('show on the rows, and the summary counts the finished ones', () => {
    const history = [
      record(NOW - 1_000, { set: 20 }),
      record(NOW - DAY),
      record(NOW - 2 * DAY, { set: 30, tosses: 12 }),
      record(NOW - 3 * DAY, { set: 10, tosses: 10 }),
    ];
    const summary = summarizeHistory(history, NOW);
    expect(summary.rows.map((r) => r.set?.done ?? null)).toEqual([true, null, false, true]);
    expect(summary.sets).toEqual({ done: 2, sessions: 3 });
    expect(setsFinishedLabel(summary.sets!)).toBe('Set finished in 2 of 3 sessions');
    expect(setsFinishedLabel({ done: 1, sessions: 1 })).toBe('Set finished in 1 of 1 session');
  });

  it('leave older histories as they were: no summary line', () => {
    expect(summarizeHistory([record(NOW - DAY)], NOW).sets).toBeNull();
    expect(summarizeHistory([], NOW).sets).toBeNull();
  });

  it("go when only part of a mixed session is shown or kept (the set counted every drill's tosses)", () => {
    const part = (bpm: number): SessionPart => ({
      bpm,
      phraseLength: 16,
      durationMs: 60_000,
      tosses: 10,
      drops: 1,
      timesCalled: { '5': 10 },
      timesDropped: { '5': 1 },
    });
    const mixed = record(DAY, { set: 20, parts: [part(140), part(155)] });
    const narrowed = narrowSession(mixed, (d) => d.bpm === 155);
    expect(narrowed).toMatchObject({ tosses: 10 });
    expect(narrowed).not.toHaveProperty('set');
    expect(narrowSession(mixed, () => true)).toBe(mixed);
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, DAY, [
      { bpm: 140, phraseLength: 16 },
    ]);
    expect(state.sessions[0]).toMatchObject({ tosses: 10 });
    expect(state.sessions[0]).not.toHaveProperty('set');
  });
});

describe('the set of a round in History', () => {
  const second = { set: 2, sets: 3 };

  it('is saved with the set, and only with one', () => {
    expect(sessionRecord(stats, { ...context, set: 10, round: second })).toMatchObject({
      set: 10,
      round: second,
    });
    expect(sessionRecord(stats, { ...context, set: 10, round: null })).not.toHaveProperty('round');
    expect(sessionRecord(stats, { ...context, set: 0, round: second })).not.toHaveProperty('round');
  });

  it('survives storage; a broken round, or one without a set, is dropped', () => {
    const saved = [record(2 * DAY, { set: 20, round: second }), record(DAY, { set: 20 })];
    expect(parseStoredHistory(serializeHistory(saved))).toEqual(saved);
    for (const raw of [
      null,
      '2 of 3',
      { set: 4, sets: 3 },
      { set: 0, sets: 3 },
      { set: 1, sets: 1 },
      { set: 1.5, sets: 3 },
      { set: 1, sets: 500 },
    ]) {
      const json = JSON.stringify({
        version: 1,
        sessions: [{ ...record(DAY), set: 20, round: raw }],
      });
      expect(parseStoredHistory(json)[0]).not.toHaveProperty('round');
    }
    const setless = JSON.stringify({ version: 1, sessions: [{ ...record(DAY), round: second }] });
    expect(parseStoredHistory(setless)[0]).not.toHaveProperty('round');
  });

  it('reads as "Set 2 of 3" in the row and for screen readers', () => {
    const done = sessionSet(record(DAY, { set: 20, round: second }))!;
    expect(sessionSetLabel(done)).toBe('✓ Set 2 of 3 · 20 tosses');
    expect(sessionSetSpoken(done)).toBe('set 2 of 3, 20 tosses, finished');
    const early = sessionSet(record(DAY, { set: 20, tosses: 12, round: second }))!;
    expect(sessionSetLabel(early)).toBe('Set 2 of 3 · 12 of 20');
    expect(sessionSetSpoken(early)).toBe('set 2 of 3, 20 tosses, stopped after 12');
    expect(summarizeHistory([record(DAY, { set: 20, round: second })], NOW).rows[0].set).toEqual(
      done,
    );
  });

  it('goes with the set when drills are taken out of a mixed session', () => {
    const parts: SessionPart[] = [
      { ...record(0), preset: 'A', bpm: 150 },
      { ...record(0), preset: 'B' },
    ].map(
      ({ bpm, phraseLength, preset, durationMs, tosses, drops, timesCalled, timesDropped }) => ({
        bpm,
        phraseLength,
        ...(preset ? { preset } : {}),
        durationMs,
        tosses,
        drops,
        timesCalled,
        timesDropped,
      }),
    );
    const mixed = record(DAY, { set: 40, round: second, tosses: 40, parts, preset: 'B' });
    const { state } = deleteDrillsFromHistory({ sessions: [mixed], deleted: [] }, DAY, [
      { bpm: 150, phraseLength: 16, preset: 'A' },
    ]);
    expect(state.sessions[0]).toMatchObject({ tosses: 20 });
    expect(state.sessions[0]).not.toHaveProperty('round');
    expect(narrowSession(mixed, (d) => d.bpm === 155)).not.toHaveProperty('round');
  });
});
