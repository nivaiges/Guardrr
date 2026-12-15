import { renderHook } from '@testing-library/react-native';

import {
  CallSequence,
  EMPTY_STATS,
  PracticeCue,
  SessionStats,
  TossSettings,
  createRng,
  cueForTick,
  recordCue,
  resumeStats,
} from '../../engine';
import { useStreakGoal } from '../useStreakGoal';

const THREES: TossSettings = {
  phraseLength: 8,
  leadCounts: 2,
  allowedTossCounts: [3],
  allowRepeats: true,
};

/** Cues and stats of a session, one count at a time. */
function player() {
  const calls = new CallSequence(THREES, createRng(1));
  let count = 0;
  return (stats: SessionStats): { stats: SessionStats; cue: PracticeCue } => {
    const tick = { tick: count * 2, countIndex: count, subdivision: 0 };
    const cue = cueForTick(tick, THREES, calls);
    count++;
    return { stats: recordCue(stats, cue, count * 500), cue };
  };
}

type Props = {
  goalCount: number;
  running: boolean;
  startedAt: number | null;
  stats: SessionStats;
  cue: PracticeCue | null;
};

async function watch(goalCount: number) {
  const reached: number[] = [];
  let props: Props = { goalCount, running: true, startedAt: 1, stats: EMPTY_STATS, cue: null };
  const { rerender } = await renderHook(
    (p: Props) =>
      useStreakGoal({ ...p, phraseLength: 8, onReached: (hit) => reached.push(hit.streak) }),
    { initialProps: props },
  );
  let next = player();
  return {
    reached,
    async set(change: Partial<Props>) {
      props = { ...props, ...change };
      await rerender(props);
    },
    async playPhrases(n: number) {
      for (let i = 0; i < n * 8; i++) await this.set(next(props.stats));
    },
    /** Stop, then play again from a fresh count-in, in the same session or a new one. */
    async restart(startedAt: number) {
      await this.set({ running: false, cue: null });
      const stats = startedAt === props.startedAt ? resumeStats(props.stats) : EMPTY_STATS;
      next = player();
      await this.set({ running: true, startedAt, stats });
    },
  };
}

describe('useStreakGoal', () => {
  it('reports the goal once, then its next multiple', async () => {
    const w = await watch(2);
    await w.playPhrases(3); // the count-in phrase and two tosses
    expect(w.reached).toEqual([2]);
    await w.playPhrases(1);
    expect(w.reached).toEqual([2]);
    await w.playPhrases(1);
    expect(w.reached).toEqual([2, 4]);
  });

  it('plays on after Resume instead of reporting the same goal again', async () => {
    const w = await watch(2);
    await w.playPhrases(3);
    await w.restart(1);
    await w.playPhrases(2);
    expect(w.reached).toEqual([2]);
    await w.playPhrases(1);
    expect(w.reached).toEqual([2, 4]);
  });

  it('starts over with a new session', async () => {
    const w = await watch(2);
    await w.playPhrases(3);
    await w.restart(2);
    await w.playPhrases(3);
    expect(w.reached).toEqual([2, 2]);
  });

  it('stays quiet without a goal', async () => {
    const w = await watch(0);
    await w.playPhrases(5);
    expect(w.reached).toEqual([]);
  });
});
