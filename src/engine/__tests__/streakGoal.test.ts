import { CallSequence, DEFAULT_TOSS_SETTINGS, TossSettings } from '../announce';
import { CALL_LANGUAGES } from '../callWords';
import { PracticeCue, cueForTick } from '../practice';
import { createRng } from '../random';
import { EMPTY_STATS, SessionStats, catchStreak, recordCue, toggleDrop } from '../stats';
import { DEFAULT_PRACTICE_SETTINGS, parseStoredSettings } from '../storedSettings';
import {
  GoalHit,
  STREAK_GOAL_OPTIONS,
  goalProgress,
  goalProgressLabel,
  goalProgressSpoken,
  goalReached,
  goalSpeechFits,
  goalSpeechText,
  goalStoppedNote,
  parseStoredStreakGoal,
  showStreakNote,
  streakGoalNote,
  streakLine,
} from '../streakGoal';

const drill = (over: Partial<TossSettings> = {}): TossSettings => ({
  ...DEFAULT_TOSS_SETTINGS,
  phraseLength: 8,
  leadCounts: 2,
  allowedTossCounts: [3],
  ...over,
});

/** Plays a session, asking for the goal after every tick as the app does. */
function session(settings: TossSettings, goal: number) {
  const calls = new CallSequence(settings, createRng(1));
  let stats: SessionStats = EMPTY_STATS;
  let tick = 0;
  let lastToss = 0;
  const hits: (GoalHit & { phrase: number; count: number })[] = [];
  const check = (cue: PracticeCue) => {
    const hit = goalReached(stats, cue.count, settings.phraseLength, goal, lastToss);
    if (!hit) return;
    lastToss = hit.toss;
    hits.push({ ...hit, phrase: cue.phrase, count: cue.count });
  };
  const api = {
    hits,
    /** Play up to and including this count of this phrase (with its "and"). */
    playTo(phrase: number, count: number) {
      const end = (phrase * settings.phraseLength + count) * 2;
      for (; tick < end; tick++) {
        const cue = cueForTick(
          { tick, countIndex: Math.floor(tick / 2), subdivision: tick % 2 },
          settings,
          calls,
        );
        stats = recordCue(stats, cue, tick * 250);
        check(cue);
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

describe('goalReached', () => {
  it('is reached two counts after the catch that completes the streak, once', () => {
    const s = session(drill(), 3).playTo(3, 4);
    expect(s.hits).toEqual([]);
    s.playTo(3, 5);
    expect(s.hits).toEqual([{ streak: 3, toss: 3, phrase: 3, count: 5 }]);
    s.playTo(4, 8);
    expect(s.hits).toHaveLength(1);
  });

  it('comes round again at each multiple', () => {
    const s = session(drill(), 3).playTo(9, 8);
    expect(s.hits.map((h) => h.streak)).toEqual([3, 6, 9]);
  });

  it('is not reached when the toss is marked dropped in those two counts', () => {
    const s = session(drill(), 3).playTo(3, 4).drop().playTo(5, 8);
    expect(s.hits).toEqual([]);
    // Three more catches after the drop on toss 3.
    s.playTo(6, 8);
    expect(s.hits).toEqual([{ streak: 3, toss: 6, phrase: 6, count: 5 }]);
  });

  it('is not repeated when a drop on the goal toss is marked and undone', () => {
    const s = session(drill(), 3).playTo(3, 5).drop().playTo(3, 6).drop().playTo(3, 8);
    expect(s.hits).toHaveLength(1);
  });

  it('never waits past the end of the phrase, so a stop comes before the next release', () => {
    for (const [call, expected] of [
      [7, 8],
      [7.5, 8],
      [8, 8],
    ]) {
      const s = session(drill({ allowedTossCounts: [call] }), 3).playTo(5, 8);
      expect(s.hits.slice(0, 1)).toEqual([{ streak: 3, toss: 3, phrase: 3, count: expected }]);
    }
  });

  it('does nothing without a goal', () => {
    expect(session(drill(), 0).playTo(9, 8).hits).toEqual([]);
  });
});

describe('goalProgress', () => {
  it('counts towards the goal, then towards the next multiple', () => {
    expect(goalProgress(EMPTY_STATS, 0)).toBeNull();
    expect(goalProgress(EMPTY_STATS, 3)).toEqual({ streak: 0, target: 3, reached: false });
    const s = session(drill(), 3);
    expect(goalProgress(s.playTo(2, 8).stats, 3)).toMatchObject({ streak: 2, target: 3 });
    expect(goalProgress(s.playTo(3, 8).stats, 3)).toMatchObject({ target: 3, reached: true });
    expect(goalProgress(s.playTo(4, 8).stats, 3)).toEqual({
      streak: 4,
      target: 6,
      reached: false,
    });
    expect(goalProgress(s.drop().stats, 3)).toEqual({ streak: 0, target: 3, reached: false });
  });

  it('reads as a short line and as a sentence', () => {
    const at = (streak: number, reached = false) => ({ streak, target: 10, reached });
    expect(goalProgressLabel(at(0), false)).toBe('Goal: 10 in a row');
    expect(goalProgressLabel(at(0), true)).toBe('0 of 10 in a row');
    expect(goalProgressLabel(at(10, true), true)).toBe('✓ 10 in a row');
    expect(goalProgressSpoken(at(7))).toBe('Streak goal: 7 of 10 caught in a row');
    expect(goalProgressSpoken(at(10, true))).toBe('Streak goal reached: 10 caught in a row');
  });
});

describe('saying the goal', () => {
  it('says it in the language of the calls', () => {
    expect(goalSpeechText(10)).toBe('ten in a row');
    expect(goalSpeechText(5, 'es')).toBe('cinco sin fallar');
    expect(goalSpeechText(80)).toBe('80 in a row');
    const said = CALL_LANGUAGES.map((language) => goalSpeechText(20, language));
    expect(new Set(said).size).toBe(CALL_LANGUAGES.length);
  });

  it('fits only when the voice is done before the next call', () => {
    // Called on count 13 of 16; "ten in a row" is 4 syllables, 1 s at normal speed.
    const settings = drill({ phraseLength: 16, leadCounts: 4 });
    expect(goalSpeechFits(10, 11, settings, 120, 1)).toBe(true);
    expect(goalSpeechFits(10, 12, settings, 120, 1)).toBe(false);
    expect(goalSpeechFits(10, 13, settings, 120, 1)).toBe(false);
    expect(goalSpeechFits(10, 15, settings, 120, 1)).toBe(false);
  });

  it('says in the note when there is no room for it', () => {
    const roomy = drill({ phraseLength: 16, leadCounts: 4, allowedTossCounts: [3, 5] });
    const goal = { count: 5, stop: false };
    expect(streakGoalNote({ count: 0, stop: true }, roomy, 120, 1)).toMatch(/starts over/);
    expect(streakGoalNote(goal, roomy, 120, 1)).toBe(
      'Says “five in a row” after the catch, then counts on to 10.',
    );
    expect(streakGoalNote(goal, { ...roomy, allowedTossCounts: [3, 12] }, 120, 1)).toMatch(
      /longer tosses it only shows on screen/,
    );
    const tight = drill({ leadCounts: 4, allowedTossCounts: [5] });
    expect(streakGoalNote(goal, tight, 120, 1)).toMatch(/no room to say it/);
    // Stopping leaves all the room there is.
    expect(streakGoalNote({ count: 5, stop: true }, tight, 120, 1)).toMatch(
      /^Stops at 5 in a row and says “five in a row”/,
    );
  });
});

describe('goalStoppedNote', () => {
  const summary = { tosses: 14, duration: '3:05' };
  it('says what was reached and how to go on', () => {
    expect(goalStoppedNote(10, 10, summary, true)).toBe(
      '10 in a row! Goal reached after 14 tosses (3:05), saved in History. ' +
        'Keep going continues this session; Start begins a new one.',
    );
    expect(goalStoppedNote(10, 10, summary, false)).toMatch(/Tap Start to go again\.$/);
  });
  it('takes it back when the last toss is marked dropped after the stop', () => {
    expect(goalStoppedNote(10, 0, summary, true)).toMatch(/^Marked as a drop, so 10 in a row/);
  });
});

describe('saved goal', () => {
  it('is off by default and for settings saved before it existed', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.streakGoal).toEqual({ count: 0, stop: false });
    expect(parseStoredSettings('{"bpm":120}').streakGoal).toEqual({ count: 0, stop: false });
  });
  it('keeps valid goals and drops invalid parts', () => {
    for (const count of STREAK_GOAL_OPTIONS) {
      expect(parseStoredStreakGoal({ count, stop: true })).toEqual({ count, stop: true });
    }
    expect(parseStoredStreakGoal({ count: 7, stop: 'yes' })).toEqual({ count: 0, stop: false });
    expect(parseStoredStreakGoal(null)).toEqual({ count: 0, stop: false });
  });
});

describe('streakLine ("Show my streak")', () => {
  it('says where the streak will show before Start', () => {
    expect(streakLine({ current: 0, best: 0 }, false)).toEqual({
      text: 'Streak: 0 in a row',
      spoken: 'Streak: catches in a row show here',
    });
    // A streak from an earlier session isn't carried into the next one.
    expect(streakLine({ current: 4, best: 9 }, false).text).toBe('Streak: 0 in a row');
  });

  it('counts catches in a row while practicing', () => {
    expect(streakLine({ current: 0, best: 0 }, true)).toEqual({
      text: '0 in a row',
      spoken: 'Streak: 0 caught in a row',
    });
    expect(streakLine({ current: 7, best: 7 }, true)).toEqual({
      text: '7 in a row',
      spoken: 'Streak: 7 caught in a row',
    });
  });

  it('keeps the best run in view after a drop', () => {
    expect(streakLine({ current: 2, best: 9 }, true)).toEqual({
      text: '2 in a row · best 9',
      spoken: 'Streak: 2 caught in a row, best 9',
    });
    expect(streakLine({ current: 0, best: 3 }, true).text).toBe('0 in a row · best 3');
  });

  it('follows a session as tosses are caught and dropped', () => {
    const settings = drill();
    const calls = new CallSequence(settings, createRng(3));
    let stats: SessionStats = EMPTY_STATS;
    // Count-in phrase plus three phrases: three tosses caught.
    for (let tick = 0; tick < 8 * 4 * 2; tick++) {
      const cue = cueForTick(
        { tick, countIndex: Math.floor(tick / 2), subdivision: tick % 2 },
        settings,
        calls,
      );
      stats = recordCue(stats, cue, tick * 250);
    }
    expect(streakLine(catchStreak(stats), true).text).toBe('3 in a row');
    stats = toggleDrop(stats);
    expect(streakLine(catchStreak(stats), true).text).toBe('0 in a row · best 2');
  });

  it('notes what the toggle does', () => {
    expect(showStreakNote(true)).toContain('7 in a row · best 12');
    expect(showStreakNote(false)).toBe('Only the stats on this page count your streak.');
  });
});
