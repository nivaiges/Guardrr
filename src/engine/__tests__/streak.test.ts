import { CallSequence, DEFAULT_TOSS_SETTINGS, TossSettings } from '../announce';
import { cueForTick } from '../practice';
import { createRng } from '../random';
import {
  EMPTY_STATS,
  SessionStats,
  catchStreak,
  recordCue,
  resumeStats,
  streakLabel,
  streakSpoken,
  summarizeStats,
  toggleDrop,
} from '../stats';

const MS_PER_TICK = 250;
// 8-count phrases, calls caught on 2–5: one toss per phrase after the count-in phrase.
const SETTINGS: TossSettings = {
  ...DEFAULT_TOSS_SETTINGS,
  phraseLength: 8,
  leadCounts: 4,
  allowedTossCounts: [2, 3, 4, 5],
};

/** A running session: play counts, optionally marking drops along the way. */
function session(seed = 2) {
  const calls = new CallSequence(SETTINGS, createRng(seed));
  let stats: SessionStats = EMPTY_STATS;
  let tick = 0;
  const api = {
    /** Play `counts` counts (with their "and" ticks). */
    play(counts: number) {
      for (const end = tick + counts * 2; tick < end; tick++) {
        const cue = cueForTick(
          { tick, countIndex: Math.floor(tick / 2), subdivision: tick % 2 },
          SETTINGS,
          calls,
        );
        stats = recordCue(stats, cue, tick * MS_PER_TICK);
      }
      return api;
    },
    drop() {
      stats = toggleDrop(stats);
      return api;
    },
    get stats() {
      return stats;
    },
  };
  return api;
}

describe('catchStreak', () => {
  it('is zero before the first catch', () => {
    expect(catchStreak(EMPTY_STATS)).toEqual({ current: 0, best: 0 });
    // Count-in phrase, then the first toss released and still in the air.
    const s = session().play(9).stats;
    expect(s.tosses).toBe(1);
    expect(catchStreak(s)).toEqual({ current: 0, best: 0 });
  });

  it('counts a toss once it is caught', () => {
    const s = session().play(8 * 4).stats;
    expect(s.tosses).toBe(3);
    expect(catchStreak(s)).toEqual({ current: 3, best: 3 });
  });

  it('starts over after a drop and keeps the best run', () => {
    const s = session()
      .play(8 * 5) // four tosses caught
      .play(8) // fifth toss, caught by the phrase end
      .drop() // ... marked dropped (past the grace period)
      .play(8 * 2).stats; // two more caught
    expect(s.tosses).toBe(7);
    expect(s.droppedTosses).toEqual([5]);
    expect(catchStreak(s)).toEqual({ current: 2, best: 4 });
  });

  it('a toss marked dropped while still in the air counts at once (as the drop)', () => {
    const stats: SessionStats = {
      ...EMPTY_STATS,
      tosses: 3,
      recent: [
        { phrase: 1, call: 7, caught: true },
        { phrase: 2, call: 7, caught: true },
        { phrase: 3, call: 7, dropped: true },
      ],
      droppedTosses: [3],
    };
    expect(catchStreak(stats)).toEqual({ current: 0, best: 2 });
  });

  it('a drop marked in the grace period lands on the toss before', () => {
    const s = session()
      .play(8 * 4) // three caught
      .play(1) // toss 4 released
      .drop().stats; // grace: marks toss 3
    expect(s.droppedTosses).toEqual([3]);
    // Toss 4 is in the air: not counted yet.
    expect(catchStreak(s)).toEqual({ current: 0, best: 2 });
  });

  it('undoing a drop joins the runs again', () => {
    const run = session()
      .play(8 * 3)
      .drop()
      .play(8 * 2);
    expect(catchStreak(run.stats)).toEqual({ current: 2, best: 2 });
    // Undo is for the latest toss only; mark/unmark it to check the join.
    const marked = run.drop().stats;
    expect(marked.droppedTosses).toEqual([2, 4]);
    expect(catchStreak(marked)).toEqual({ current: 0, best: 1 });
    const undone = run.drop().stats;
    expect(undone.droppedTosses).toEqual([2]);
    expect(catchStreak(undone)).toEqual({ current: 2, best: 2 });
  });

  it('stays exact past the 50 recent tosses', () => {
    const run = session()
      .play(8 * 2)
      .drop(); // toss 1 dropped
    run.play(8 * 60);
    expect(run.stats.recent).toHaveLength(50);
    expect(catchStreak(run.stats)).toEqual({ current: 60, best: 60 });
  });

  it('carries on across Resume', () => {
    const before = session()
      .play(8 * 4)
      .drop().stats; // toss 3 dropped
    const resumed = resumeStats(before);
    expect(catchStreak(resumed)).toEqual({ current: 0, best: 2 });
  });

  it('ignores marks outside the session (hand-built stats)', () => {
    const stats: SessionStats = {
      ...EMPTY_STATS,
      tosses: 2,
      recent: [
        { phrase: 1, call: 3, caught: true },
        { phrase: 2, call: 3, caught: true },
      ],
      droppedTosses: [0, 9],
    };
    expect(catchStreak(stats)).toEqual({ current: 2, best: 2 });
  });
});

describe('streak in the summary', () => {
  it('summarizes the current and best streak', () => {
    const s = session()
      .play(8 * 4)
      .drop()
      .play(8).stats;
    expect(summarizeStats(s)).toMatchObject({ streak: 1, bestStreak: 2 });
  });

  it('labels the streak', () => {
    expect(streakLabel({ streak: 0, bestStreak: 0 })).toBeNull();
    expect(streakLabel({ streak: 5, bestStreak: 5 })).toBe('Streak 5');
    expect(streakLabel({ streak: 0, bestStreak: 4 })).toBe('Streak 0 · best 4');
    expect(streakSpoken({ streak: 5, bestStreak: 5 })).toBe('5 caught in a row');
    expect(streakSpoken({ streak: 1, bestStreak: 4 })).toBe('1 caught in a row, best 4');
  });
});
