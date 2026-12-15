import { useEffect, useRef } from 'react';

import { GoalHit, PracticeCue, SessionStats, goalReached } from '../engine';

export interface StreakGoalWatch {
  /** Catches in a row to reach; 0 = no goal. */
  goalCount: number;
  running: boolean;
  /** The session being played: a new one forgets the goals reached in the last. */
  startedAt: number | null;
  stats: SessionStats;
  cue: PracticeCue | null;
  phraseLength: number;
  /** Called once per goal reached (the goal, then each multiple of it). */
  onReached: (hit: GoalHit, cue: PracticeCue) => void;
}

/**
 * Watches a running session for its streak goal (see goalReached). Resuming a
 * session keeps its goals reached, so "Keep going" after a stop at 10 in a row
 * plays on to 20 instead of stopping again.
 */
export function useStreakGoal({
  goalCount,
  running,
  startedAt,
  stats,
  cue,
  phraseLength,
  onReached,
}: StreakGoalWatch): void {
  const last = useRef<{ startedAt: number | null; toss: number }>({ startedAt: null, toss: 0 });
  const callback = useRef(onReached);
  useEffect(() => {
    callback.current = onReached;
  });
  useEffect(() => {
    if (last.current.startedAt !== startedAt) last.current = { startedAt, toss: 0 };
    if (!running || !cue) return;
    const hit = goalReached(stats, cue.count, phraseLength, goalCount, last.current.toss);
    if (!hit) return;
    last.current.toss = hit.toss;
    callback.current(hit, cue);
  }, [goalCount, running, startedAt, stats, cue, phraseLength]);
}
