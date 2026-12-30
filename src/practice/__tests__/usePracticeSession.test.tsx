/**
 * usePracticeSession end to end under fake timers: Start, the count-in, the
 * call, the release, Drop, Stop and Resume, with the click player, voice,
 * haptics and keep-awake replaced by recorders.
 */
import { act, renderHook } from '@testing-library/react-native';

import { CueOptions, DEFAULT_CUE_OPTIONS, RunningSession, TossSettings } from '../../engine';
import { usePracticeSession } from '../usePracticeSession';

const mockClicks: string[] = [];
const mockSpoken: string[] = [];
const mockKeepAwake: boolean[] = [];

jest.mock('../../audio', () => ({
  configurePracticeAudio: () => Promise.resolve(),
  createClickPlayer: () => ({
    play: (kind: string) => mockClicks.push(kind),
    release: () => {},
  }),
  createVoice: () => ({
    say: (text: string) => mockSpoken.push(text),
    stop: () => {},
  }),
}));

jest.mock('../../feedback', () => ({
  createHapticPlayer: () => ({ play: () => {}, stop: () => {} }),
  useKeepAwakeWhile: (active: boolean) => {
    mockKeepAwake.push(active);
  },
}));

/** 120 BPM: a count every 500 ms, an "and" tick every 250 ms. */
const BPM = 120;
const MS_PER_COUNT = 500;
/** One call, a 5, so every phrase is predictable; 8-count phrases, called 4 before. */
const FIVES: TossSettings = {
  phraseLength: 8,
  leadCounts: 4,
  allowedTossCounts: [5],
  allowRepeats: true,
};
const CUE: CueOptions = { ...DEFAULT_CUE_OPTIONS, countOff: false };
/** Count-in = one full 8-count phrase. */
const COUNT_IN = 8;

function renderSession(showAnds = false) {
  return renderHook(
    ({ ands }: { ands: boolean }) =>
      usePracticeSession(BPM, FIVES, CUE, COUNT_IN, undefined, undefined, ands),
    { initialProps: { ands: showAnds } },
  );
}

/** Time just after count `n` (1-based, counted from Start) has played. */
const justAfter = (n: number) => (n - 1) * MS_PER_COUNT + 10;

/** Advance to just after count `n`, from Start or from just after count `from`. */
async function playCounts(n: number, from?: number) {
  await act(async () => {
    jest.advanceTimersByTime(justAfter(n) - (from === undefined ? 0 : justAfter(from)));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockClicks.length = 0;
  mockSpoken.length = 0;
  mockKeepAwake.length = 0;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('usePracticeSession', () => {
  it('is idle before Start: no cue, empty stats, the given settings', async () => {
    const { result } = await renderSession();
    expect(result.current.running).toBe(false);
    expect(result.current.cue).toBeNull();
    expect(result.current.stats.tosses).toBe(0);
    expect(result.current.activeSettings).toBe(FIVES);
    expect(result.current.startedAt).toBeNull();
  });

  it('counts in, calls the toss, releases on 1 and keeps the screen awake', async () => {
    const { result } = await renderSession();
    await act(async () => result.current.start());
    expect(result.current.running).toBe(true);
    expect(result.current.startedAt).not.toBeNull();
    expect(mockKeepAwake.at(-1)).toBe(true);

    // Count 5 of the count-in: the call (4 counts before the release).
    await playCounts(5);
    expect(mockSpoken).toEqual(['five']);
    expect(result.current.cue).toMatchObject({ count: 5, nextCall: 5 });

    // Count 9 from Start is count 1 of the first toss phrase: release, accented.
    await playCounts(9, 5);
    expect(result.current.cue).toMatchObject({ count: 1, release: true, currentCall: 5 });
    expect(result.current.stats.tosses).toBe(1);
    expect(result.current.nextCountIndex).toBe(9);
    // Counts click (accent on each release); "and" clicks are off by default.
    expect(mockClicks.filter((k) => k === 'accent').length).toBeGreaterThanOrEqual(1);
    expect(mockClicks).not.toContain('and');
  });

  it('marks a drop, keeps the stats after Stop and stops the keep-awake', async () => {
    const { result } = await renderSession();
    await act(async () => result.current.start());
    await playCounts(10);
    await act(async () => result.current.toggleDrop());
    expect(result.current.stats.drops).toBe(1);

    await act(async () => result.current.stop());
    expect(result.current.running).toBe(false);
    expect(result.current.cue).toBeNull();
    expect(result.current.stats).toMatchObject({ tosses: 1, drops: 1 });
    expect(mockKeepAwake.at(-1)).toBe(false);

    // Nothing plays after Stop.
    const clicks = mockClicks.length;
    await act(async () => {
      jest.advanceTimersByTime(4 * MS_PER_COUNT);
    });
    expect(mockClicks).toHaveLength(clicks);
  });

  it('Resume continues the session after a fresh count-in; Start begins a new one', async () => {
    const { result } = await renderSession();
    await act(async () => result.current.start());
    await playCounts(10);
    const startedAt = result.current.startedAt;
    await act(async () => result.current.stop());

    await act(async () => result.current.resume());
    expect(result.current.startedAt).toBe(startedAt);
    expect(result.current.stats.tosses).toBe(1);
    await playCounts(9);
    expect(result.current.stats.tosses).toBe(2);
    await act(async () => result.current.stop());

    await act(async () => result.current.start());
    expect(result.current.stats.tosses).toBe(0);
    await act(async () => result.current.stop());
  });

  it('counts each Resume, not Start changes now, and a new Start clears the count', async () => {
    const { result } = await renderSession();
    await act(async () => result.current.start());
    await playCounts(10);
    // Start changes now keeps the run going: not a Resume.
    await act(async () => result.current.applyNow());
    expect(result.current.running).toBe(true);
    expect(result.current.stats.resumes).toBeUndefined();
    await act(async () => result.current.stop());
    await act(async () => result.current.resume());
    expect(result.current.stats.resumes).toBe(1);
    await act(async () => result.current.stop());
    await act(async () => result.current.resume());
    expect(result.current.stats.resumes).toBe(2);
    await act(async () => result.current.stop());
    await act(async () => result.current.start());
    expect(result.current.stats.resumes).toBeUndefined();
    await act(async () => result.current.stop());
  });

  it('adds up the time between Stop and Resume, not the count-in', async () => {
    const { result } = await renderSession();
    await act(async () => result.current.start());
    await playCounts(10);
    await act(async () => result.current.stop());
    expect(result.current.stats.awayMs).toBeUndefined();
    await act(async () => {
      jest.advanceTimersByTime(90_000);
    });
    await act(async () => result.current.resume());
    expect(result.current.stats.awayMs).toBe(90_000);
    // The count-in and the toss after it are practice, not time away.
    await playCounts(10);
    await act(async () => result.current.applyNow());
    await act(async () => result.current.stop());
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    await act(async () => result.current.resume());
    expect(result.current.stats).toMatchObject({ resumes: 2, awayMs: 120_000 });
    await act(async () => result.current.stop());
    await act(async () => result.current.start());
    expect(result.current.stats.awayMs).toBeUndefined();
    await act(async () => result.current.stop());
  });

  it('updates the cue on counts only, unless Show the "and" is on', async () => {
    const { result, rerender } = await renderSession();
    await act(async () => result.current.start());
    // Halfway through count 10 (the "and" of the release's next count): still the count.
    await playCounts(10);
    await act(async () => {
      jest.advanceTimersByTime(MS_PER_COUNT / 2);
    });
    expect(result.current.cue).toMatchObject({ count: 2, subdivision: 0 });

    // Show the "and" applies from the next tick, without restarting.
    await act(async () => rerender({ ands: true }));
    await act(async () => {
      jest.advanceTimersByTime(MS_PER_COUNT);
    });
    expect(result.current.running).toBe(true);
    expect(result.current.cue).toMatchObject({ count: 3, subdivision: 1 });
    await act(async () => result.current.stop());
  });

  it('counts each toss under the drill it was played as when the tempo changes', async () => {
    const presetNameFor = (toss: TossSettings) => (toss === FIVES ? 'Fives' : null);
    const { result, rerender } = await renderHook(
      ({ bpm }: { bpm: number }) =>
        usePracticeSession(bpm, FIVES, CUE, COUNT_IN, undefined, undefined, false, presetNameFor),
      { initialProps: { bpm: BPM } },
    );
    await act(async () => result.current.start());
    // Toss 1 releases on count 9 and toss 2 on count 17, both at 120 BPM.
    await playCounts(18);
    expect(result.current.stats.tosses).toBe(2);
    // Up to 150 BPM mid-phrase: the next release is the first toss of the new drill.
    await act(async () => rerender({ bpm: 150 }));
    await act(async () => {
      jest.advanceTimersByTime(8 * 400 + 10);
    });
    expect(result.current.stats.tosses).toBe(3);
    expect(result.current.stats.parts?.map((p) => [p.bpm, p.preset, p.fromToss, p.tosses])).toEqual(
      [
        [120, 'Fives', 1, 2],
        [150, 'Fives', 3, 1],
      ],
    );
    await act(async () => result.current.stop());
  });

  it('picks each call by weight, from the session as it is when the call is spoken', async () => {
    const THREE_OR_FIVE: TossSettings = { ...FIVES, allowedTossCounts: [3, 5] };
    const asked: RunningSession[] = [];
    // Practically always a 3, until something is dropped; then a 5.
    const callWeightsFor = (session: RunningSession) => {
      asked.push(session);
      const favored = session.stats.drops > 0 ? 5 : 3;
      return (call: number) => (call === favored ? 1e9 : 1);
    };
    const { result } = await renderHook(() =>
      usePracticeSession(
        BPM,
        THREE_OR_FIVE,
        CUE,
        // The count-in is just the lead: the first call comes with the first click.
        4,
        undefined,
        undefined,
        false,
        undefined,
        callWeightsFor,
      ),
    );
    await act(async () => result.current.start());
    expect(mockSpoken).toEqual(['three']);
    expect(asked).toHaveLength(1);
    expect(asked[0].startedAt).toBe(result.current.startedAt);

    // Toss 1 releases on count 5; dropped on count 8, one count before the next call.
    await playCounts(8);
    await act(async () => result.current.toggleDrop());
    expect(mockSpoken).toEqual(['three']);
    await playCounts(9, 8);
    expect(mockSpoken).toEqual(['three', 'five']);
    await act(async () => result.current.stop());

    // A new session starts without the last one's drops.
    await act(async () => result.current.start());
    expect(asked.at(-1)?.stats.drops).toBe(0);
    expect(asked.at(-1)?.startedAt).toBe(result.current.startedAt);
    expect(mockSpoken.at(-1)).toBe('three');
    await act(async () => result.current.stop());
  });

  it('stops itself after a toss set; Resume finishes the set', async () => {
    const onDone = jest.fn();
    const { result, rerender } = await renderHook(
      ({ tosses }: { tosses: number }) =>
        usePracticeSession(
          BPM,
          FIVES,
          CUE,
          COUNT_IN,
          undefined,
          undefined,
          false,
          undefined,
          undefined,
          { tosses, onDone },
        ),
      { initialProps: { tosses: 2 } },
    );
    await act(async () => result.current.start());
    // Releases on counts 9 and 17; the set ends on count 25, which doesn't play.
    await playCounts(24);
    expect(result.current.running).toBe(true);
    expect(mockSpoken).toEqual(['five', 'five']);
    await playCounts(25, 24);
    expect(result.current.running).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.cue).toBeNull();
    expect(result.current.stats.tosses).toBe(2);
    expect(mockKeepAwake.at(-1)).toBe(false);
    const clicks = mockClicks.length;
    await playCounts(40, 25);
    expect(mockClicks).toHaveLength(clicks);

    // A set of 3 now: Resume plays the one toss left, after a fresh count-in.
    await rerender({ tosses: 3 });
    await act(async () => result.current.resume());
    await playCounts(16);
    expect(result.current.running).toBe(true);
    expect(result.current.stats.tosses).toBe(3);
    await playCounts(17, 16);
    expect(result.current.running).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(2);
    expect(mockSpoken).toEqual(['five', 'five', 'five']);
  });
});
