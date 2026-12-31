import { DEFAULT_TOSS_SETTINGS, TossSettings, announcementCountIndex } from '../announce';
import {
  COUNT_IN_OPTIONS,
  DEFAULT_COUNT_IN,
  FULL_PHRASE_COUNT_IN,
  countInLabel,
  countOffSummary,
  COUNT_OFF_PATTERNS,
  DEFAULT_COUNT_OFF_PATTERN,
  countOffPatternLabel,
  countOffWord,
  countOffWords,
  countsBeforeCall,
  customCountOffNote,
  isCountOffRest,
  DEFAULT_CUSTOM_COUNT_OFF_WORDS,
  formatCountOffWords,
  isCountOffPattern,
  MAX_COUNT_OFF_WORDS,
  parseCountOffWords,
  spokenCountOffWord,
  parseStoredCountOffWords,
  effectiveCountIn,
  firstCountIndex,
} from '../countIn';
import { phrasePosition } from '../timing';

const settings = (overrides: Partial<TossSettings> = {}): TossSettings => ({
  ...DEFAULT_TOSS_SETTINGS,
  ...overrides,
});

describe('count-in', () => {
  it('defaults to an 8-count count-off', () => {
    expect(DEFAULT_COUNT_IN).toBe(8);
    expect(effectiveCountIn(DEFAULT_COUNT_IN, settings())).toBe(8);
    expect(COUNT_IN_OPTIONS).toContain(DEFAULT_COUNT_IN);
  });

  it('treats 0 as a full lead-in phrase', () => {
    expect(effectiveCountIn(FULL_PHRASE_COUNT_IN, settings())).toBe(16);
    expect(effectiveCountIn(FULL_PHRASE_COUNT_IN, settings({ phraseLength: 32 }))).toBe(32);
    expect(firstCountIndex(FULL_PHRASE_COUNT_IN, settings())).toBe(0);
  });

  it('is never longer than a phrase', () => {
    expect(effectiveCountIn(8, settings({ phraseLength: 4, leadCounts: 2 }))).toBe(4);
    expect(effectiveCountIn(40, settings())).toBe(16);
  });

  it('is never shorter than the lead counts, so the first call is always heard', () => {
    expect(effectiveCountIn(4, settings({ leadCounts: 6 }))).toBe(6);
    expect(effectiveCountIn(4, settings({ leadCounts: 16 }))).toBe(16);
  });

  it('starts the clock part-way through the lead-in phrase', () => {
    const s = settings();
    const first = firstCountIndex(8, s);
    expect(first).toBe(8);
    expect(phrasePosition(first, s.phraseLength)).toMatchObject({ phrase: 0, count: 9 });
    // The first release (count 1 of phrase 1) comes exactly 8 counts after the first click.
    expect(s.phraseLength - first).toBe(8);
  });

  it('always plays the first announcement after the first click', () => {
    for (const phraseLength of [4, 8, 16, 32]) {
      for (let leadCounts = 1; leadCounts <= phraseLength; leadCounts++) {
        for (const countIn of [...COUNT_IN_OPTIONS, 1, 3, 12]) {
          const s = settings({ phraseLength, leadCounts, allowedTossCounts: [1] });
          expect(announcementCountIndex(1, phraseLength, leadCounts)).toBeGreaterThanOrEqual(
            firstCountIndex(countIn, s),
          );
        }
      }
    }
  });

  it('rejects negative or non-finite count-ins', () => {
    expect(() => effectiveCountIn(-1, settings())).toThrow(RangeError);
    expect(() => effectiveCountIn(Number.NaN, settings())).toThrow(RangeError);
  });

  it('labels the options', () => {
    expect(COUNT_IN_OPTIONS.map(countInLabel)).toEqual(['4', '8', 'Phrase']);
  });
});

describe('spoken count-off', () => {
  // DEFAULT_TOSS_SETTINGS: 16 counts; lead counts vary per test.
  const lead = (leadCounts: number, phraseLength = 16) => settings({ leadCounts, phraseLength });

  it('counts "5 6, 5 6 7 8" over an 8-count count-in, ending on the last count', () => {
    expect(countOffWords(8, lead(1))).toEqual([
      { count: 9, word: 'five' },
      { count: 11, word: 'six' },
      { count: 13, word: 'five' },
      { count: 14, word: 'six' },
      { count: 15, word: 'seven' },
    ]);
    expect(countOffSummary(8, lead(1))).toBe('5 6, 5 6 7');
  });

  it('stops before the call so it never talks over it', () => {
    // Lead 2: the call is on count 15, so the count-off is "5 6, 5 6".
    expect(countOffWord(14, 8, lead(2))).toBe('six');
    expect(countOffWord(15, 8, lead(2))).toBeNull();
    expect(countOffWord(16, 8, lead(2))).toBeNull();
    expect(countOffSummary(8, lead(2))).toBe('5 6, 5 6');
  });

  it('speaks the 8 only when the lead leaves room for it', () => {
    // A 1-count lead still announces on count 16; count-off words end on 15.
    expect(countOffWord(16, 8, lead(1))).toBeNull();
    // A lead of 0 isn't allowed, so the full "5 6, 5 6 7 8" is never spoken
    // in practice; the pattern itself still ends on "eight".
    expect(countOffSummary(8, lead(1))).not.toContain('8');
  });

  it('uses the quick "5 6 7 8" for a 4-count count-in', () => {
    expect(countOffWords(4, lead(1))).toEqual([
      { count: 13, word: 'five' },
      { count: 14, word: 'six' },
      { count: 15, word: 'seven' },
    ]);
  });

  it('counts only the last 8 counts of a full-phrase count-in', () => {
    expect(countOffWord(1, FULL_PHRASE_COUNT_IN, lead(2))).toBeNull();
    expect(countOffWord(8, FULL_PHRASE_COUNT_IN, lead(2))).toBeNull();
    expect(countOffWord(9, FULL_PHRASE_COUNT_IN, lead(2))).toBe('five');
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(2))).toBe('5 6, 5 6');
  });

  it('lines up with the end of any phrase length', () => {
    expect(countOffWords(8, lead(2, 32)).map((w) => w.count)).toEqual([25, 27, 29, 30]);
    // An 8-count phrase with a full-phrase count-in is the whole phrase.
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(2, 8))).toBe('5 6, 5 6');
    // A 6-count phrase is too short for the long pattern: quick count-off.
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(1, 6))).toBe('5 6 7');
  });

  it('has nothing to say when the lead covers the whole count-off', () => {
    expect(countOffSummary(4, lead(4))).toBeNull();
    expect(countOffWords(4, lead(4))).toEqual([]);
  });

  it('rejects counts outside the phrase', () => {
    expect(() => countOffWord(0, 8, lead(2))).toThrow(RangeError);
    expect(() => countOffWord(17, 8, lead(2))).toThrow(RangeError);
  });
});

describe('count-off patterns', () => {
  const lead = (leadCounts: number, phraseLength = 16) => settings({ leadCounts, phraseLength });

  it('offers prep (default), straight, quick, ready and custom, with chip labels', () => {
    expect(COUNT_OFF_PATTERNS).toEqual(['prep', 'straight', 'quick', 'ready', 'custom']);
    expect(DEFAULT_COUNT_OFF_PATTERN).toBe('prep');
    expect(COUNT_OFF_PATTERNS.map(countOffPatternLabel)).toEqual([
      '5 6, 5 6 7 8',
      '1 – 8',
      '5 6 7 8',
      'Ready, and',
      'Your words',
    ]);
    expect(isCountOffPattern('custom')).toBe(true);
    expect(isCountOffPattern('quick')).toBe(true);
    expect(isCountOffPattern('ready')).toBe(true);
    expect(isCountOffPattern('go')).toBe(false);
    expect(isCountOffPattern(undefined)).toBe(false);
  });

  it('is "5 6, 5 6 7 8" by default, same as before patterns existed', () => {
    expect(countOffWords(8, lead(1), 'prep')).toEqual(countOffWords(8, lead(1)));
  });

  it('counts a straight "1 2 3 4 5 6 7 8", one word per count', () => {
    expect(countOffWords(8, lead(1), 'straight')).toEqual([
      { count: 9, word: 'one' },
      { count: 10, word: 'two' },
      { count: 11, word: 'three' },
      { count: 12, word: 'four' },
      { count: 13, word: 'five' },
      { count: 14, word: 'six' },
      { count: 15, word: 'seven' },
    ]);
    expect(countOffSummary(8, lead(1), 'straight')).toBe('1 2 3 4 5 6 7');
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(2), 'straight')).toBe('1 2 3 4 5 6');
  });

  it('counts only "5 6 7 8" on the last four counts for quick', () => {
    expect(countOffWords(8, lead(1), 'quick')).toEqual([
      { count: 13, word: 'five' },
      { count: 14, word: 'six' },
      { count: 15, word: 'seven' },
    ]);
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(2), 'quick')).toBe('5 6');
  });

  it('falls back to "5 6 7 8" when the count-in is too short for eight counts', () => {
    expect(countOffSummary(4, lead(1), 'straight')).toBe('5 6 7');
    expect(countOffSummary(4, lead(1), 'prep')).toBe('5 6 7');
    expect(countOffSummary(FULL_PHRASE_COUNT_IN, lead(1, 6), 'straight')).toBe('5 6 7');
  });

  it('still stops before the call', () => {
    expect(countOffWord(13, 8, lead(4), 'straight')).toBeNull();
    expect(countOffSummary(8, lead(4), 'straight')).toBe('1 2 3 4');
    expect(countOffSummary(8, lead(4), 'quick')).toBeNull();
  });
});

describe('"ready, and" count-off', () => {
  const lead = (leadCounts: number, phraseLength = 16) => settings({ leadCounts, phraseLength });

  it('says "ready, and" on the two counts just before the call', () => {
    // 16 counts, lead 4: the call is spoken on 13, so "ready" on 11 and "and" on 12.
    expect(countOffWords(8, lead(4), 'ready')).toEqual([
      { count: 11, word: 'ready' },
      { count: 12, word: 'and' },
    ]);
    expect(countOffSummary(8, lead(4), 'ready')).toBe('"ready, and"');
  });

  it('follows the lead, unlike the number patterns', () => {
    // Lead 4 leaves no room for "5 6 7 8" in a 4-count count-in's last counts, but "ready, and" fits.
    expect(countOffSummary(8, lead(4), 'quick')).toBeNull();
    expect(countOffWords(8, lead(1), 'ready')).toEqual([
      { count: 14, word: 'ready' },
      { count: 15, word: 'and' },
    ]);
    expect(countOffWords(FULL_PHRASE_COUNT_IN, lead(8), 'ready')).toEqual([
      { count: 7, word: 'ready' },
      { count: 8, word: 'and' },
    ]);
    expect(countOffWords(8, lead(4, 8), 'ready')).toEqual([
      { count: 3, word: 'ready' },
      { count: 4, word: 'and' },
    ]);
  });

  it('says nothing when the count-in leaves under two counts before the call', () => {
    // A 4-count count-in with lead 3: one count before the call — no lone "and".
    expect(countOffWords(4, lead(3), 'ready')).toEqual([]);
    expect(countOffSummary(4, lead(3), 'ready')).toBeNull();
    // A 4-count count-in with lead 2: exactly two counts, so both words.
    expect(countOffWords(4, lead(2), 'ready')).toEqual([
      { count: 13, word: 'ready' },
      { count: 14, word: 'and' },
    ]);
  });

  it('never speaks on or after the call', () => {
    for (let count = 13; count <= 16; count++) {
      expect(countOffWord(count, 8, lead(4), 'ready')).toBeNull();
    }
  });
});

describe('custom count-off words', () => {
  const lead = (leadCounts: number, phraseLength = 16) => settings({ leadCounts, phraseLength });

  it('parses typed words: spaces or commas, punctuation dropped, lower case', () => {
    expect(parseCountOffWords('Hit it!')).toEqual(['hit', 'it']);
    expect(parseCountOffWords('  ready,set ,  GO  ')).toEqual(['ready', 'set', 'go']);
    expect(parseCountOffWords("let's go-go")).toEqual(["let's", 'go-go']);
    expect(parseCountOffWords('... "and" -')).toEqual(['and', '-']);
    expect(parseCountOffWords('')).toEqual([]);
    expect(parseCountOffWords(' , ')).toEqual([]);
  });

  it('keeps accented letters and digits', () => {
    expect(parseCountOffWords('¡Listos, ya! 2')).toEqual(['listos', 'ya', '2']);
    expect(parseCountOffWords('prêt')).toEqual(['prêt']);
  });

  it('caps the number and length of words', () => {
    expect(parseCountOffWords('a b c d e f g h i j')).toHaveLength(MAX_COUNT_OFF_WORDS);
    expect(parseCountOffWords('supercalifragilistic')[0]).toBe('supercalifragili');
  });

  it('formats words back for the text field', () => {
    expect(formatCountOffWords(['hit', 'it'])).toBe('hit it');
    expect(formatCountOffWords(parseCountOffWords(formatCountOffWords(['a', 'b'])))).toBe('a b');
  });

  it('repairs stored words', () => {
    expect(parseStoredCountOffWords(['Hit', 'it!'])).toEqual(['hit', 'it']);
    expect(parseStoredCountOffWords(['go', 3, null])).toEqual(['go']);
    expect(parseStoredCountOffWords([])).toEqual([]);
    expect(parseStoredCountOffWords('hit it')).toEqual([...DEFAULT_CUSTOM_COUNT_OFF_WORDS]);
    expect(parseStoredCountOffWords(undefined)).toEqual(['ready', 'set']);
  });

  it('speaks the words one per count, ending just before the call', () => {
    // 16 counts, lead 4: the call is on 13.
    expect(countOffWords(8, lead(4), 'custom', ['hit', 'it'])).toEqual([
      { count: 11, word: 'hit' },
      { count: 12, word: 'it' },
    ]);
    expect(countOffWords(8, lead(1), 'custom', ['and', 'a', 'one', 'two'])).toEqual([
      { count: 12, word: 'and' },
      { count: 13, word: 'a' },
      { count: 14, word: 'one' },
      { count: 15, word: 'two' },
    ]);
    expect(countOffSummary(8, lead(4), 'custom', ['hit', 'it'])).toBe('"hit, it"');
  });

  it('defaults to "ready, set"', () => {
    expect(countOffSummary(8, lead(4), 'custom')).toBe('"ready, set"');
  });

  it('speaks all the words or none', () => {
    // A 4-count count-in with lead 2 leaves two counts before the call.
    expect(countsBeforeCall(4, lead(2))).toBe(2);
    expect(countOffWords(4, lead(2), 'custom', ['one', 'two', 'three'])).toEqual([]);
    expect(countOffSummary(4, lead(2), 'custom', ['one', 'two', 'three'])).toBeNull();
    expect(countOffWords(4, lead(2), 'custom', ['go'])).toEqual([{ count: 14, word: 'go' }]);
  });

  it('says nothing with no words', () => {
    expect(countOffWords(8, lead(4), 'custom', [])).toEqual([]);
    expect(countOffSummary(8, lead(4), 'custom', [])).toBeNull();
  });

  it('never speaks on or after the call', () => {
    const words = ['a', 'b', 'c', 'd'];
    for (let count = 13; count <= 16; count++) {
      expect(countOffWord(count, FULL_PHRASE_COUNT_IN, lead(4), 'custom', words)).toBeNull();
    }
  });

  it('explains when the words are spoken, or why not', () => {
    expect(customCountOffNote(['hit', 'it'], 8, lead(4))).toBe(
      'Spoken on counts 11–12, one word per count, then the call.',
    );
    expect(customCountOffNote(['go'], 8, lead(4))).toBe('Spoken on count 12, then the call.');
    expect(customCountOffNote(['a', 'b', 'c'], 4, lead(2))).toBe(
      '3 words but only 2 counts before the call — shorten the lead, lengthen the count-in or drop a word.',
    );
    expect(customCountOffNote(['a', 'b'], 4, lead(3))).toBe(
      '2 words but only 1 count before the call — shorten the lead, lengthen the count-in or drop a word.',
    );
    expect(customCountOffNote([], 8, lead(4))).toBe(
      'Type up to 8 words, one per count — a - holds a count, and+a says two on one.',
    );
  });
  it('reads a lone dash as a held count, dropping holds before the first word', () => {
    expect(parseCountOffWords('ready - - set')).toEqual(['ready', '-', '-', 'set']);
    expect(parseCountOffWords('ready _ set –')).toEqual(['ready', '-', 'set', '-']);
    expect(parseCountOffWords('- - hit it')).toEqual(['hit', 'it']);
    expect(parseCountOffWords('- _ --')).toEqual([]);
    expect(parseCountOffWords('a - b - c - d - e')).toHaveLength(MAX_COUNT_OFF_WORDS);
    expect(isCountOffRest('-')).toBe(true);
    expect(isCountOffRest('go-go')).toBe(false);
  });

  it('joins words said on one count with a plus', () => {
    expect(parseCountOffWords('and+a one')).toEqual(['and+a', 'one']);
    expect(parseCountOffWords('And + a, ONE ++ two')).toEqual(['and+a', 'one+two']);
    expect(parseCountOffWords('+go+ +')).toEqual(['go']);
    expect(formatCountOffWords(['and+a', '-', 'one'])).toBe('and+a - one');
    expect(spokenCountOffWord('and+a', 'custom')).toBe('and a');
    expect(spokenCountOffWord('and+a', 'custom', 'es')).toBe('and a');
  });

  it('holds a count silently, so the cue starts earlier', () => {
    // 16 counts, lead 4: the call is on 13; "ready - - set" ends on 12.
    const words = ['ready', '-', '-', 'set'];
    expect(countOffWords(8, lead(4), 'custom', words)).toEqual([
      { count: 9, word: 'ready' },
      { count: 12, word: 'set' },
    ]);
    expect(countOffWord(10, 8, lead(4), 'custom', words)).toBeNull();
    expect(countOffSummary(8, lead(4), 'custom', words)).toBe('"ready, –, –, set"');
    expect(countOffSummary(8, lead(4), 'custom', ['and+a', 'one'])).toBe('"and a, one"');
    // A hold just before the call: the last word is two counts early.
    expect(countOffWords(8, lead(4), 'custom', ['go', '-'])).toEqual([{ count: 11, word: 'go' }]);
  });

  it('counts the holds when the words have to fit', () => {
    // A 4-count count-in with lead 2 leaves two counts: "go -" fits, "go - -" doesn't.
    expect(countOffWords(4, lead(2), 'custom', ['go', '-'])).toEqual([{ count: 13, word: 'go' }]);
    expect(countOffWords(4, lead(2), 'custom', ['go', '-', '-'])).toEqual([]);
    expect(countOffSummary(4, lead(2), 'custom', ['go', '-', '-'])).toBeNull();
  });

  it('says which counts are held', () => {
    expect(customCountOffNote(['ready', '-', 'set'], 8, lead(4))).toBe(
      'Spoken on counts 10–12, count 11 held, then the call.',
    );
    expect(customCountOffNote(['a', '-', 'b', '-'], 8, lead(4))).toBe(
      'Spoken on counts 9–12, counts 10 and 12 held, then the call.',
    );
    expect(customCountOffNote(['a', '-', '-', 'b', '-'], FULL_PHRASE_COUNT_IN, lead(4))).toBe(
      'Spoken on counts 8–12, counts 9, 10 and 12 held, then the call.',
    );
    expect(customCountOffNote(['go', '-', '-'], 4, lead(2))).toBe(
      '3 counts with the holds but only 2 counts before the call — shorten the lead, lengthen the count-in or drop a word.',
    );
  });
});
