import { CallSequence, DEFAULT_TOSS_SETTINGS, TossSettings } from '../announce';
import { createRng } from '../random';
import { callTooLongWarning, syllablesIn } from '../callTiming';
import {
  CALL_LANGUAGES,
  andWordIn,
  callLanguageEnglishName,
  callLanguageLabel,
  callWordsIn,
  isCallLanguage,
  numberWordIn,
  readyWordIn,
  speechTagFor,
  voiceTestPhraseIn,
} from '../callWords';
import { countOffWords, spokenCountOffWord } from '../countIn';
import { cueForTick, numberWord, speechTextForCall } from '../practice';
import {
  parseStoredSettings,
  serializeSettings,
  DEFAULT_PRACTICE_SETTINGS,
} from '../storedSettings';
import { VoiceInfo, callLanguage, callVoices, voiceLabel } from '../voices';

describe('numberWordIn', () => {
  it('keeps the English words unchanged', () => {
    for (let n = 0; n <= 64; n++) expect(numberWordIn(n, 'en')).toBe(numberWord(n));
    expect(numberWordIn(21)).toBe('twenty-one');
  });

  it('counts 1–8 in each language', () => {
    const one2eight = (l: Parameters<typeof numberWordIn>[1]) =>
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => numberWordIn(n, l)).join(' ');
    expect(one2eight('es')).toBe('uno dos tres cuatro cinco seis siete ocho');
    expect(one2eight('fr')).toBe('un deux trois quatre cinq six sept huit');
    expect(one2eight('de')).toBe('eins zwei drei vier fünf sechs sieben acht');
    expect(one2eight('nl')).toBe('een twee drie vier vijf zes zeven acht');
    expect(one2eight('it')).toBe('uno due tre quattro cinque sei sette otto');
    expect(one2eight('pt')).toBe('um dois três quatro cinco seis sete oito');
  });

  it('spells the teens and twenties the way each language does', () => {
    expect([16, 21, 22, 30, 31, 64].map((n) => numberWordIn(n, 'es'))).toEqual([
      'dieciséis',
      'veintiuno',
      'veintidós',
      'treinta',
      'treinta y uno',
      'sesenta y cuatro',
    ]);
    expect([17, 21, 22, 31, 32].map((n) => numberWordIn(n, 'fr'))).toEqual([
      'dix-sept',
      'vingt et un',
      'vingt-deux',
      'trente et un',
      'trente-deux',
    ]);
    expect([21, 24, 30, 32].map((n) => numberWordIn(n, 'de'))).toEqual([
      'einundzwanzig',
      'vierundzwanzig',
      'dreißig',
      'zweiunddreißig',
    ]);
    expect([21, 22, 23, 24, 32].map((n) => numberWordIn(n, 'nl'))).toEqual([
      'eenentwintig',
      'tweeëntwintig',
      'drieëntwintig',
      'vierentwintig',
      'tweeëndertig',
    ]);
    expect([17, 21, 23, 28, 30, 31, 38, 64].map((n) => numberWordIn(n, 'it'))).toEqual([
      'diciassette',
      'ventuno',
      'ventitré',
      'ventotto',
      'trenta',
      'trentuno',
      'trentotto',
      'sessantaquattro',
    ]);
    expect([14, 16, 19, 21, 30, 32, 64].map((n) => numberWordIn(n, 'pt'))).toEqual([
      'catorze',
      'dezesseis',
      'dezenove',
      'vinte e um',
      'trinta',
      'trinta e dois',
      'sessenta e quatro',
    ]);
  });

  it('has a word for every count in every language', () => {
    for (const l of CALL_LANGUAGES) {
      for (let n = 0; n <= 64; n++) expect(numberWordIn(n, l)).toMatch(/^\S/);
    }
  });

  it('rejects numbers outside 0..64', () => {
    expect(() => numberWordIn(65, 'es')).toThrow(RangeError);
    expect(() => numberWordIn(2.5, 'fr')).toThrow(RangeError);
  });
});

describe('calls in other languages', () => {
  it('says "and" calls with the counting "and"', () => {
    expect(CALL_LANGUAGES.map((l) => andWordIn(l))).toEqual([
      'and',
      'y',
      'et',
      'und',
      'en',
      'e',
      'e',
    ]);
    expect(callWordsIn(3.5, 'it')).toBe('tre e');
    expect(callWordsIn(21.5, 'pt')).toBe('vinte e um e');
    expect(callWordsIn(2.5, 'es')).toBe('dos y');
    expect(callWordsIn(3.5, 'de')).toBe('drei und');
    expect(callWordsIn(5, 'nl')).toBe('vijf');
  });

  it('speechTextForCall follows callLanguage, rotation names stay as named', () => {
    expect(speechTextForCall(5, { callLanguage: 'es' })).toBe('cinco');
    expect(speechTextForCall(4.5, { callLanguage: 'fr' })).toBe('quatre et');
    expect(speechTextForCall(5)).toBe('five');
    const rotations = {
      callNaming: 'rotations' as const,
      rotationMap: { single: 2, double: 3, triple: 4, quad: 5 },
      callLanguage: 'de' as const,
    };
    expect(speechTextForCall(3, rotations)).toBe('double');
    expect(speechTextForCall(7, rotations)).toBe('sieben');
  });

  it('the cue speaks the call in the chosen language', () => {
    const settings: TossSettings = {
      ...DEFAULT_TOSS_SETTINGS,
      phraseLength: 8,
      leadCounts: 4,
      allowedTossCounts: [6],
    };
    const calls = new CallSequence(settings, createRng(1));
    // Count 5 of the lead-in phrase announces phrase 1's call.
    const cue = cueForTick({ tick: 4, countIndex: 4, subdivision: 0 }, settings, calls, {
      callLanguage: 'nl',
    });
    expect(cue.speak).toBe('zes');
  });

  it('labels each language in its own name, with an English name for screen readers', () => {
    expect(CALL_LANGUAGES.map(callLanguageLabel)).toEqual([
      'English',
      'Español',
      'Français',
      'Deutsch',
      'Nederlands',
      'Italiano',
      'Português',
    ]);
    expect(callLanguageEnglishName('nl')).toBe('Dutch');
    expect(callLanguageEnglishName('it')).toBe('Italian');
    expect(callLanguageEnglishName('pt')).toBe('Portuguese');
  });

  it('tests the voice with "five" in the language', () => {
    expect(voiceTestPhraseIn()).toBe('five');
    expect(voiceTestPhraseIn('de')).toBe('fünf');
    expect(voiceTestPhraseIn('it')).toBe('cinque');
    expect(voiceTestPhraseIn('pt')).toBe('cinco');
  });

  it('accepts only the offered languages from storage', () => {
    expect(isCallLanguage('es')).toBe(true);
    expect(isCallLanguage('it')).toBe(true);
    expect(isCallLanguage('pt')).toBe(true);
    expect(isCallLanguage('ja')).toBe(false);
    expect(isCallLanguage(undefined)).toBe(false);
  });
});

describe('count-off in other languages', () => {
  const settings: TossSettings = { ...DEFAULT_TOSS_SETTINGS, phraseLength: 16, leadCounts: 1 };

  it('translates the prep, straight and quick counts and "ready, and"', () => {
    const said = countOffWords(8, settings, 'prep').map((w) =>
      spokenCountOffWord(w.word, 'prep', 'es'),
    );
    expect(said).toEqual(['cinco', 'seis', 'cinco', 'seis', 'siete']);
    expect(spokenCountOffWord('ready', 'ready', 'fr')).toBe(readyWordIn('fr'));
    expect(spokenCountOffWord('and', 'ready', 'de')).toBe('und');
    expect(spokenCountOffWord('one', 'straight', 'nl')).toBe('een');
    expect(spokenCountOffWord('ready', 'ready', 'it')).toBe('pronti');
    expect(spokenCountOffWord('ready', 'ready', 'pt')).toBe('prontos');
    expect(spokenCountOffWord('and', 'ready', 'pt')).toBe('e');
  });

  it('says the performer’s own words as typed', () => {
    expect(spokenCountOffWord('five', 'custom', 'es')).toBe('five');
    expect(spokenCountOffWord('hit', 'custom', 'de')).toBe('hit');
  });

  it('leaves English alone', () => {
    expect(spokenCountOffWord('five', 'prep', 'en')).toBe('five');
    expect(spokenCountOffWord('ready', 'ready')).toBe('ready');
  });
});

describe('syllables in other languages', () => {
  it('counts vowel groups, saying a Spanish or German final e', () => {
    expect(syllablesIn('siete', 'es')).toBe(2);
    expect(syllablesIn('veintisiete', 'es')).toBe(4);
    expect(syllablesIn('dos y', 'es')).toBe(2);
    expect(syllablesIn('sieben und', 'de')).toBe(3);
    expect(syllablesIn('fünf', 'de')).toBe(1);
  });

  it('drops a silent French final e, splits a Dutch trema', () => {
    expect(syllablesIn('quatre', 'fr')).toBe(1);
    expect(syllablesIn('vingt et un', 'fr')).toBe(3);
    expect(syllablesIn('tweeëntwintig', 'nl')).toBe(4);
  });

  it('says the Italian and Portuguese final e', () => {
    expect(syllablesIn('sette', 'it')).toBe(2);
    expect(syllablesIn('cinque e', 'it')).toBe(3);
    expect(syllablesIn('sete', 'pt')).toBe(2);
    expect(syllablesIn('dois e', 'pt')).toBe(2);
    expect(syllablesIn('quatro', 'pt')).toBe(2);
  });

  it('warns about the longest call as said in the language', () => {
    const settings: TossSettings = {
      ...DEFAULT_TOSS_SETTINGS,
      phraseLength: 16,
      leadCounts: 1,
      allowedTossCounts: [3, 7],
    };
    // "siete" (2 syllables) at 200 BPM and one lead count (300 ms) can't fit.
    const w = callTooLongWarning(settings, 200, 1, { callLanguage: 'es' });
    expect(w?.spoken).toBe('siete');
    expect(w?.speechMs).toBe(500);
    // "trois" and "sept" are one syllable each in French: both fit.
    expect(callTooLongWarning(settings, 200, 1, { callLanguage: 'fr' })).toBeNull();
  });
});

describe('voices for other languages', () => {
  const v = (identifier: string, language: string): VoiceInfo => ({
    identifier,
    name: identifier,
    quality: 'Default',
    language,
  });
  const all = [v('en', 'en-US'), v('es-es', 'es-ES'), v('es-mx', 'es_MX'), v('de', 'de-DE')];

  it('offers only voices of the calls’ language, the phone’s variety first', () => {
    expect(callVoices(all, 'es-MX', 'es').map((x) => x.identifier)).toEqual(['es-mx', 'es-es']);
    expect(callVoices(all, 'en-US', 'es').map((x) => x.identifier)).toEqual(['es-es', 'es-mx']);
    expect(callVoices(all, 'en-US', 'de').map((x) => x.identifier)).toEqual(['de']);
    expect(callVoices(all, 'en-US', 'nl')).toEqual([]);
  });

  it('names the regions of the other languages', () => {
    expect(voiceLabel(v('x', 'es-MX'))).toBe('x (Mexico)');
    expect(voiceLabel(v('x', 'nl-BE'))).toBe('x (Belgium)');
    expect(voiceLabel(v('x', 'it-IT'))).toBe('x (Italy)');
    expect(voiceLabel(v('x', 'pt-PT'))).toBe('x (Portugal)');
    expect(voiceLabel(v('x', 'pt_BR'))).toBe('x (Brazil)');
  });

  it('speaks with the phone’s variety, else a default', () => {
    expect(callLanguage('es-MX', 'es')).toBe('es-MX');
    expect(callLanguage('en-US', 'es')).toBe('es-ES');
    expect(callLanguage('fr_ca', 'fr')).toBe('fr-CA');
    expect(callLanguage(undefined, 'nl')).toBe('nl-NL');
    expect(speechTagFor('de', 'de')).toBe('de');
    expect(callLanguage('en-US', 'it')).toBe('it-IT');
    expect(callLanguage('en-US', 'pt')).toBe('pt-BR');
    expect(callLanguage('pt-PT', 'pt')).toBe('pt-PT');
  });
});

describe('stored call language', () => {
  it('defaults to English and round-trips', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.cue.callLanguage).toBe('en');
    const saved = {
      ...DEFAULT_PRACTICE_SETTINGS,
      cue: { ...DEFAULT_PRACTICE_SETTINGS.cue, callLanguage: 'fr' as const },
    };
    expect(parseStoredSettings(serializeSettings(saved)).cue.callLanguage).toBe('fr');
  });

  it('ignores an unknown language', () => {
    const json = JSON.stringify({ cue: { callLanguage: 'tlh' } });
    expect(parseStoredSettings(json).cue.callLanguage).toBe('en');
  });
});
