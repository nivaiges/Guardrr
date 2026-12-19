import { CallSequence, DEFAULT_TOSS_SETTINGS, TossSettings } from '../announce';
import { CALL_LANGUAGES } from '../callWords';
import { PracticeCue, cueForTick } from '../practice';
import { createRng } from '../random';
import {
  TOSS_SET_OPTIONS,
  cueWithinSet,
  parseStoredTossSet,
  setDoneNote,
  setDoneSpeechText,
  setDurationMs,
  setProgress,
  setProgressLabel,
  setProgressSpoken,
  setReleasesLeft,
  tossSetAccessibilityLabel,
  tossSetLabel,
  tossSetNote,
} from '../tossSet';

const drill = (over: Partial<TossSettings> = {}): TossSettings => ({
  ...DEFAULT_TOSS_SETTINGS,
  phraseLength: 8,
  leadCounts: 2,
  allowedTossCounts: [3],
  ...over,
});

/** Every tick of a run from the start of the lead-in phrase, through the set, as played. */
function playSet(settings: TossSettings, releasesLeft: number | null, maxPhrases = 10) {
  const calls = new CallSequence(settings, createRng(1));
  const played: PracticeCue[] = [];
  let end: PracticeCue | null = null;
  for (let tick = 0; tick < maxPhrases * settings.phraseLength * 2; tick++) {
    const cue = cueForTick(
      { tick, countIndex: Math.floor(tick / 2), subdivision: tick % 2 },
      settings,
      calls,
      { callHaptics: true },
    );
    const within = cueWithinSet(cue, releasesLeft);
    if (within === 'end') {
      end = cue;
      break;
    }
    played.push(within);
  }
  return { played, end };
}

describe('toss sets', () => {
  it('offers no set and a few common set lengths', () => {
    expect(TOSS_SET_OPTIONS[0]).toBe(0);
    expect(TOSS_SET_OPTIONS).toEqual([...TOSS_SET_OPTIONS].sort((a, b) => a - b));
    expect(tossSetLabel(0)).toBe('Off');
    expect(tossSetLabel(20)).toBe('20');
    expect(tossSetAccessibilityLabel(0)).toBe('No set, practice until Stop');
    expect(tossSetAccessibilityLabel(20)).toBe('20 tosses, then stop');
  });

  it('reads a saved set length, falling back to no set', () => {
    expect(parseStoredTossSet(20)).toBe(20);
    expect(parseStoredTossSet(7)).toBe(0);
    expect(parseStoredTossSet('10')).toBe(0);
    expect(parseStoredTossSet(undefined)).toBe(0);
  });

  it('counts the releases a run has left', () => {
    expect(setReleasesLeft(0, 5)).toBeNull();
    expect(setReleasesLeft(20, 0)).toBe(20);
    // Resume after 12 tosses of a 20-toss set: 8 more.
    expect(setReleasesLeft(20, 12)).toBe(8);
    expect(setReleasesLeft(10, 14)).toBe(0);
  });

  it('plays the whole last phrase and ends where the next release would be', () => {
    const settings = drill();
    const { played, end } = playSet(settings, 3);
    expect(played.filter((c) => c.release).map((c) => c.phrase)).toEqual([1, 2, 3]);
    // The last tick played is the "and" of count 8 of toss 3's phrase.
    const last = played[played.length - 1];
    expect([last.phrase, last.count, last.subdivision]).toEqual([3, 8, 1]);
    expect(end).toMatchObject({ phrase: 4, count: 1, subdivision: 0, release: true });
    // Every catch of the set still happens.
    expect(played.filter((c) => c.catch).map((c) => c.phrase)).toEqual([1, 2, 3]);
  });

  it('never speaks, buzzes or shows the call for a toss past the set', () => {
    const { played } = playSet(drill(), 2);
    expect(played.filter((c) => c.speak).map((c) => c.announcedPhrase)).toEqual([1, 2]);
    expect(played.filter((c) => c.haptic === 'call')).toHaveLength(2);
    // No "next" call in the last phrase.
    expect(played.filter((c) => c.phrase === 2).every((c) => c.nextCall === null)).toBe(true);
    // The tosses of the set are shown as usual.
    expect(played.some((c) => c.phrase === 1 && c.nextCall !== null)).toBe(true);
  });

  it('leaves the cues alone without a set', () => {
    const { played, end } = playSet(drill(), null, 4);
    expect(end).toBeNull();
    expect(played.filter((c) => c.speak)).toHaveLength(4);
  });

  it('ends at the first release when the set is already done', () => {
    const { played, end } = playSet(drill(), 0);
    expect(end).toMatchObject({ phrase: 1, count: 1 });
    expect(played.some((c) => c.speak)).toBe(false);
  });

  it('shows the set, then the toss being played', () => {
    expect(setProgress(3, 0)).toBeNull();
    const before = setProgress(0, 20)!;
    expect(setProgressLabel(before, false)).toBe('Set: 20 tosses');
    expect(setProgressLabel(before, true)).toBe('Set: 20 tosses');
    expect(setProgressSpoken(before, true)).toBe('Set of 20 tosses');
    const mid = setProgress(7, 20)!;
    expect(mid).toEqual({ toss: 7, target: 20, done: false });
    expect(setProgressLabel(mid, true)).toBe('Toss 7 of 20');
    expect(setProgressSpoken(mid, true)).toBe('Set: toss 7 of 20');
    // Not running: the line shows the set itself.
    expect(setProgressLabel(mid, false)).toBe('Set: 20 tosses');
    const done = setProgress(20, 20)!;
    expect(done.done).toBe(true);
    expect(setProgressLabel(done, true)).toBe('✓ Toss 20 of 20');
    expect(setProgress(23, 20)!.toss).toBe(20);
  });

  it('works out how long a set takes, count-in included', () => {
    // 155 BPM, 16 counts, 8-count count-in, 20 tosses: (8 + 320) counts.
    const settings = drill({ phraseLength: 16, leadCounts: 4 });
    expect(setDurationMs(20, settings, 155, 8)).toBeCloseTo((328 * 60_000) / 155);
    expect(tossSetNote(20, settings, 155, 8)).toBe(
      "Stops after the 20th toss's phrase: about 2:06 at 155 BPM.",
    );
    expect(tossSetNote(0, settings, 155, 8)).toBe(
      'Practice runs until Stop. Pick a set to stop after so many tosses.',
    );
    expect(tossSetNote(10, settings, 120, 0, true)).toBe(
      "Stops after the 10th toss's phrase, or at the streak goal if that comes first: about 1:28 at 120 BPM.",
    );
  });

  it('writes ordinals', () => {
    const settings = drill();
    const nth = (n: number) => tossSetNote(n, settings, 120, 8).split(' ')[3];
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 50].map(nth)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '50th',
    ]);
  });

  it('says the set is done, in every call language', () => {
    expect(setDoneNote({ tosses: 20, catches: 17, duration: '2:08' })).toBe(
      'Set done: 20 tosses, 17 caught (2:08), saved in History. Start begins the next set.',
    );
    expect(setDoneSpeechText()).toBe('done');
    for (const language of CALL_LANGUAGES) expect(setDoneSpeechText(language)).toMatch(/^\p{L}+$/u);
  });
});
