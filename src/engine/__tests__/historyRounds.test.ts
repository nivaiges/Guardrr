import { SessionRecord, historyRounds, roundsFinishedLabel, summarizeHistory } from '../history';

const MIN = 60_000;
const NOW = new Date(2026, 11, 25, 18, 0).getTime();
const T0 = NOW - 60 * MIN;

/** A session of a round of `sets` sets of 20, `minute` minutes after T0. */
function inRound(
  minute: number,
  set: number,
  sets: number,
  overrides: Partial<SessionRecord> = {},
): SessionRecord {
  return {
    startedAt: T0 + minute * MIN,
    durationMs: 2 * MIN,
    bpm: 155,
    phraseLength: 16,
    tosses: 20,
    drops: 1,
    timesCalled: { '5': 20 },
    timesDropped: { '5': 1 },
    set: 20,
    round: { set, sets },
    ...overrides,
  };
}

/** Newest first, like History. */
const newestFirst = (...records: SessionRecord[]) =>
  [...records].sort((a, b) => b.startedAt - a.startedAt);

describe('rounds of sets in History', () => {
  it('group the sets that follow on, oldest round first, and add them up', () => {
    const history = newestFirst(inRound(0, 1, 3), inRound(3, 2, 3), inRound(6, 3, 3, { drops: 4 }));
    expect(historyRounds(history)).toEqual([
      {
        startedAt: T0,
        sets: 3,
        target: 20,
        played: [1, 2, 3],
        done: true,
        tosses: 60,
        drops: 6,
      },
    ]);
  });

  it('are unfinished when a set is stopped early or the round stops short', () => {
    const stoppedEarly = [inRound(0, 1, 2), inRound(3, 2, 2, { tosses: 12 })];
    const short = [inRound(10, 1, 3), inRound(13, 2, 3)];
    const rounds = historyRounds(newestFirst(...stoppedEarly, ...short));
    expect(rounds.map((r) => [r.played, r.done])).toEqual([
      [[1, 2], false],
      [[1, 2], false],
    ]);
  });

  it('begin again on set 1, a different round, or a set left out', () => {
    const history = newestFirst(
      inRound(0, 1, 2),
      inRound(3, 1, 2), // Stopped and started over
      inRound(6, 2, 2),
      inRound(9, 1, 3), // Another number of sets
      inRound(12, 3, 3), // Set 2 deleted
      inRound(15, 1, 2, { set: 10, tosses: 10 }),
      inRound(18, 2, 2), // Another set length
    );
    expect(historyRounds(history).map((r) => [r.sets, r.target, r.played, r.done])).toEqual([
      [2, 20, [1], false],
      [2, 20, [1, 2], true],
      [3, 20, [1], false],
      [3, 20, [3], false],
      [2, 10, [1], false],
      [2, 20, [2], false],
    ]);
  });

  it('are broken by a session outside a round, and leave plain sets alone', () => {
    const plain = { ...inRound(3, 1, 2) };
    delete plain.round;
    const history = newestFirst(inRound(0, 1, 2), plain, inRound(6, 2, 2));
    expect(historyRounds(history).map((r) => r.played)).toEqual([[1], [2]]);
    expect(historyRounds([plain])).toEqual([]);
    expect(historyRounds([])).toEqual([]);
  });

  it('are counted in the History totals, and only when there is one', () => {
    const history = newestFirst(inRound(0, 1, 2), inRound(3, 2, 2), inRound(10, 1, 2));
    expect(summarizeHistory(history, NOW).rounds).toEqual({ done: 1, rounds: 2 });
    const plain = { ...inRound(0, 1, 2) };
    delete plain.round;
    expect(summarizeHistory([plain], NOW).rounds).toBeNull();
  });

  it('read "All sets done in 1 of 2 rounds"', () => {
    expect(roundsFinishedLabel({ done: 1, rounds: 2 })).toBe('All sets done in 1 of 2 rounds');
    expect(roundsFinishedLabel({ done: 0, rounds: 1 })).toBe('All sets done in 0 of 1 round');
  });
});
