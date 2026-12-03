import { DEFAULT_TOSS_SETTINGS, TossSettings } from '../announce';
import {
  MS_PER_SYLLABLE,
  callLeadMs,
  callTooLongWarning,
  describeCallTooLong,
  estimatedSpeechMs,
  syllablesIn,
} from '../callTiming';
import { PRACTICE_PRESETS } from '../presets';
import { DEFAULT_ROTATION_MAP } from '../rotations';
import { DEFAULT_VOICE_RATE, VOICE_RATE_OPTIONS } from '../voiceRate';

const settings = (overrides: Partial<TossSettings> = {}): TossSettings => ({
  ...DEFAULT_TOSS_SETTINGS,
  ...overrides,
});

describe('syllablesIn', () => {
  it('counts the words calls are said with', () => {
    expect(syllablesIn('five')).toBe(1);
    expect(syllablesIn('seven')).toBe(2);
    expect(syllablesIn('seven and')).toBe(3);
    expect(syllablesIn('eleven and')).toBe(4);
    expect(syllablesIn('twenty-one')).toBe(3);
    expect(syllablesIn('thirty-two')).toBe(3);
    expect(syllablesIn('triple')).toBe(2);
    expect(syllablesIn('quad')).toBe(1);
    expect(syllablesIn('sixes')).toBe(2);
  });

  it('guesses unknown words from vowel groups', () => {
    expect(syllablesIn('hit it')).toBe(2);
    expect(syllablesIn('ready')).toBe(2);
    expect(syllablesIn('go')).toBe(1);
    expect(syllablesIn('cue')).toBe(1);
    expect(syllablesIn('Rhythm')).toBe(1);
  });

  it('ignores extra spaces and is case-blind', () => {
    expect(syllablesIn('  Seven   AND ')).toBe(3);
    expect(syllablesIn('')).toBe(0);
  });
});

describe('estimatedSpeechMs', () => {
  it('scales with syllables and the voice rate', () => {
    expect(estimatedSpeechMs('five', 1)).toBe(MS_PER_SYLLABLE);
    expect(estimatedSpeechMs('seven and', 1)).toBe(3 * MS_PER_SYLLABLE);
    expect(estimatedSpeechMs('seven and', 0.8)).toBeGreaterThan(estimatedSpeechMs('seven and', 1));
    expect(estimatedSpeechMs('seven and', 1.3)).toBeLessThan(estimatedSpeechMs('seven and', 1));
  });

  it('rejects a rate that is not positive', () => {
    expect(() => estimatedSpeechMs('five', 0)).toThrow(RangeError);
    expect(() => estimatedSpeechMs('five', NaN)).toThrow(RangeError);
  });
});

describe('callLeadMs', () => {
  it('is the lead counts at the tempo', () => {
    expect(callLeadMs(120, 4)).toBe(2000);
    expect(callLeadMs(150, 1)).toBe(400);
  });
});

describe('callTooLongWarning', () => {
  it('is quiet for every built-in preset at the default voice speed', () => {
    for (const preset of PRACTICE_PRESETS) {
      expect(callTooLongWarning(preset.toss, preset.bpm, DEFAULT_VOICE_RATE)).toBeNull();
    }
  });

  it('is quiet for every built-in preset even with the slow voice', () => {
    for (const preset of PRACTICE_PRESETS) {
      expect(callTooLongWarning(preset.toss, preset.bpm, 0.8)).toBeNull();
    }
  });

  it('warns when the longest call outlasts a short lead at a fast tempo', () => {
    // 150 BPM, call 1 count before the release: 400 ms to say "seven".
    const w = callTooLongWarning(
      settings({ leadCounts: 1, allowedTossCounts: [3, 5, 7] }),
      150,
      0.8,
    );
    expect(w).toEqual({
      code: 'call-too-long',
      call: 7,
      spoken: 'seven',
      speechMs: 625,
      leadMs: 400,
      leadCountsNeeded: 2,
      fasterRate: 1.3,
      rate: 0.8,
      phraseLength: 16,
    });
  });

  it('picks the longest call to say, not the largest number', () => {
    const w = callTooLongWarning(
      settings({ leadCounts: 1, allowedTossCounts: [3.5, 8] }),
      150,
      DEFAULT_VOICE_RATE,
    );
    expect(w?.call).toBe(3.5);
    expect(w?.spoken).toBe('three and');
  });

  it('only looks at calls that fit inside the phrase', () => {
    // "seven" doesn't fit a 4-count phrase, so only "two" is ever said.
    expect(
      callTooLongWarning(
        settings({ phraseLength: 4, leadCounts: 1, allowedTossCounts: [2, 7] }),
        150,
        0.8,
      ),
    ).toBeNull();
  });

  it('uses the rotation name when calls are said by name', () => {
    const names = { callNaming: 'rotations' as const, rotationMap: DEFAULT_ROTATION_MAP };
    // 3 is the triple: two syllables instead of one.
    const s = settings({ leadCounts: 1, allowedTossCounts: [3] });
    expect(callTooLongWarning(s, 160, DEFAULT_VOICE_RATE)).toBeNull();
    expect(callTooLongWarning(s, 160, DEFAULT_VOICE_RATE, names)?.spoken).toBe('triple');
  });

  it('offers no faster voice when even the fastest is too slow', () => {
    const w = callTooLongWarning(
      settings({ leadCounts: 1, allowedTossCounts: [11.5] }),
      240,
      DEFAULT_VOICE_RATE,
    );
    expect(w?.fasterRate).toBeNull();
    expect(w?.leadCountsNeeded).toBe(Math.ceil(w!.speechMs / 250));
  });

  it('offers the slowest voice speed that is fast enough', () => {
    const fastest = Math.max(...VOICE_RATE_OPTIONS.map((o) => o.rate));
    // "seven" at 150 BPM, 1 lead count = 400 ms: Normal 500, Fast 455, Faster 385.
    const w = callTooLongWarning(settings({ leadCounts: 1, allowedTossCounts: [7] }), 150, 1);
    expect(w?.fasterRate).toBe(fastest);
  });

  it('does not warn when the call just fits', () => {
    // "five" at rate 1.0 = 250 ms; 240 BPM = 250 ms a count.
    expect(
      callTooLongWarning(settings({ leadCounts: 1, allowedTossCounts: [5] }), 240, 1),
    ).toBeNull();
  });
});

describe('describeCallTooLong', () => {
  it('names the call, both times and the fixes', () => {
    const w = callTooLongWarning(settings({ leadCounts: 1, allowedTossCounts: [7] }), 150, 0.8)!;
    expect(describeCallTooLong(w)).toBe(
      '“seven” takes about 0.6 s to say at Slow, but the release comes 0.4 s after the call. ' +
        'To hear it all before you let go, call 2 counts before the release or pick the Faster voice.',
    );
  });

  it('suggests a slower tempo when no voice speed is fast enough', () => {
    const w = callTooLongWarning(
      settings({ leadCounts: 1, allowedTossCounts: [11.5] }),
      240,
      DEFAULT_VOICE_RATE,
    )!;
    expect(describeCallTooLong(w)).toMatch(
      /call \d counts before the release or slow the tempo\.$/,
    );
  });

  it('leaves out a lead longer than the phrase', () => {
    const w = callTooLongWarning(
      settings({ phraseLength: 4, leadCounts: 1, allowedTossCounts: [2.5] }),
      400,
      0.8,
    )!;
    expect(w.leadCountsNeeded).toBeGreaterThan(4);
    expect(describeCallTooLong(w)).toMatch(/To hear it all before you let go, slow the tempo\.$/);
  });
});
