import { CALL_LANGUAGES } from '../callWords';
import {
  DEFAULT_SET_COUNT,
  EMPTY_ROUND,
  SET_COUNT_OPTIONS,
  addSetToRound,
  effectiveSetCount,
  parseStoredSetCount,
  roundDoneAnnouncement,
  roundDoneNote,
  roundDoneSpeechText,
  roundOver,
  roundProgressLabel,
  roundSetLabel,
  setCountAccessibilityLabel,
  setCountLabel,
  setCountNote,
} from '../setRounds';
import { setRestingNote } from '../setRest';
import { setDoneSpeechText } from '../tossSet';

describe('number of sets', () => {
  it('offers no end, then 2 to 5 sets, and parses what was saved', () => {
    expect(SET_COUNT_OPTIONS).toEqual([0, 2, 3, 4, 5]);
    expect(DEFAULT_SET_COUNT).toBe(0);
    for (const n of SET_COUNT_OPTIONS) expect(parseStoredSetCount(n)).toBe(n);
    for (const bad of [undefined, null, '3', 1, 6, -2, 2.5, NaN, {}]) {
      expect(parseStoredSetCount(bad)).toBe(0);
    }
  });

  it('labels the chips', () => {
    expect(SET_COUNT_OPTIONS.map(setCountLabel)).toEqual(['No end', '2', '3', '4', '5']);
    expect(setCountAccessibilityLabel(0)).toBe('No end, sets keep coming until Stop');
    expect(setCountAccessibilityLabel(3)).toBe('3 sets, then stop');
  });

  it('only counts with a set and a rest', () => {
    expect(effectiveSetCount(3, 20, 60)).toBe(3);
    expect(effectiveSetCount(3, 0, 60)).toBe(0);
    expect(effectiveSetCount(3, 20, 0)).toBe(0);
    expect(effectiveSetCount(0, 20, 60)).toBe(0);
  });

  it('says how long the round takes, rests between sets only', () => {
    expect(setCountNote(0, 20, 60, 130_000)).toBe(
      'Sets keep coming until Stop (or Stay stopped during a break).',
    );
    // 3 × 2:10 + 2 × 1:00 = 8:30.
    expect(setCountNote(3, 20, 60, 130_000)).toBe(
      '3 sets of 20 with 1:00 rests: about 8:30 in all, then practice stops and says ' +
        '“all sets done”.',
    );
    expect(setCountNote(2, 10, 30, 34_000)).toMatch(/^2 sets of 10 with 0:30 rests: about 1:38 /);
  });

  it('adds up sets of different lengths (a round that builds up to tempo)', () => {
    // 2:30 + 2:20 + 2:10 + 2 × 1:00 = 9:00.
    expect(setCountNote(3, 20, 60, [150_000, 140_000, 130_000])).toMatch(/: about 9:00 in all/);
    // A short list repeats its last length: 1:00 + 0:50 + 0:50 + 2 × 0:30 = 3:40.
    expect(setCountNote(3, 10, 30, [60_000, 50_000])).toMatch(/: about 3:40 in all/);
    expect(setCountNote(3, 20, 60, [130_000])).toBe(setCountNote(3, 20, 60, 130_000));
  });

  it('labels the set within the round', () => {
    expect(roundSetLabel(2, 3)).toBe('Set 2 of 3');
    expect(roundSetLabel(4, 3)).toBe('Set 3 of 3');
    expect(roundSetLabel(1, 0)).toBeNull();
    expect(roundSetLabel(0, 3)).toBeNull();
    expect(setRestingNote({ tosses: 20, catches: 18, duration: '2:10' }, 42, 'Set 1 of 3')).toBe(
      'Set 1 of 3 done: 20 tosses, 18 caught (2:10), saved in History. Next set in 0:42.',
    );
  });

  it('is over after the last set, never without a number of sets', () => {
    expect(roundOver(2, 3)).toBe(false);
    expect(roundOver(3, 3)).toBe(true);
    expect(roundOver(4, 3)).toBe(true);
    expect(roundOver(99, 0)).toBe(false);
  });

  it('adds the sets up, without the breaks', () => {
    const one = addSetToRound(EMPTY_ROUND, { tosses: 20, catches: 18, durationMs: 130_000 });
    const two = addSetToRound(one, { tosses: 20, catches: 20, durationMs: 129_500 });
    expect(two).toEqual({ sets: 2, tosses: 40, catches: 38, durationMs: 259_500 });
    expect(EMPTY_ROUND.sets).toBe(0);
    expect(roundDoneNote(two)).toBe(
      'All 2 sets done: 40 tosses, 38 caught (4:19 practicing), saved in History. ' +
        'Start begins a new round.',
    );
    expect(roundDoneAnnouncement(two)).toBe(
      'All 2 sets done. 38 of 40 caught in 4 minutes 19 seconds.',
    );
  });

  it('says "all sets done" in every call language, unlike a set\'s "done"', () => {
    expect(roundDoneSpeechText()).toBe('all sets done');
    const words = CALL_LANGUAGES.map(roundDoneSpeechText);
    expect(new Set(words).size).toBe(CALL_LANGUAGES.length);
    for (const lang of CALL_LANGUAGES) {
      expect(roundDoneSpeechText(lang)).not.toBe(setDoneSpeechText(lang));
    }
  });

  it('shows the round on the practice page', () => {
    expect(roundProgressLabel(0, 0, true)).toBeNull();
    expect(roundProgressLabel(0, 3, false)).toBe('3 sets');
    expect(roundProgressLabel(0, 3, true)).toBe('Set 1 of 3');
    expect(roundProgressLabel(1, 3, false)).toBe('Next: set 2 of 3');
    expect(roundProgressLabel(1, 3, true)).toBe('Set 2 of 3');
    expect(roundProgressLabel(3, 3, true)).toBe('Set 3 of 3');
  });
});
