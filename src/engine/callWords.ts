/**
 * The words the voice says, in the language the calls are spoken in.
 *
 * Most guards count in English, so English stays the default whatever the
 * phone's language. A guard that counts in Spanish, French, German, Dutch,
 * Italian or Portuguese can switch (Settings → Sound → "Calls in"): the call ("cinco", "dos y"), the
 * count-off ("cinco seis, cinco seis siete ocho") and "ready, and" are then
 * said in that language, by a voice of that language. Rotation names
 * ("double") and the performer's own count-off words are said as written:
 * they're the guard's own jargon, not numbers to translate.
 *
 * The "and" between counts is each language's musical counting word: "y",
 * "et", "und", "en", "e" ("uno y dos y" is how Spanish-speaking musicians
 * count eighths, "uno e due e" Italian ones, "um e dois e" Brazilian ones).
 *
 * Portuguese uses the Brazilian spellings ("dezesseis", "dezenove"): Brazil's
 * marching bands are where most Portuguese-speaking guards are, and calls
 * past 15 are rare (a voice from Portugal reads them fine).
 *
 * Pure, no React.
 */

export type CallLanguage = 'en' | 'es' | 'fr' | 'de' | 'nl' | 'it' | 'pt';

export const CALL_LANGUAGES: readonly CallLanguage[] = ['en', 'es', 'fr', 'de', 'nl', 'it', 'pt'];

export const DEFAULT_CALL_LANGUAGE: CallLanguage = 'en';

export function isCallLanguage(v: unknown): v is CallLanguage {
  return typeof v === 'string' && (CALL_LANGUAGES as readonly string[]).includes(v);
}

/** The language's own name, as the picker shows it. */
export function callLanguageLabel(language: CallLanguage): string {
  return LANGUAGES[language].label;
}

/** The English name, for screen readers that would mispronounce "Español" in an English voice. */
export function callLanguageEnglishName(language: CallLanguage): string {
  return LANGUAGES[language].englishName;
}

interface LanguageWords {
  label: string;
  englishName: string;
  /** Speech language when the phone isn't set to this language. */
  defaultTag: string;
  /** 0..20. */
  units: readonly string[];
  /** 0, 10, 20 .. 60 (index = tens). */
  tens: readonly string[];
  /** 21..64 that aren't a multiple of ten. */
  compound(tens: number, ones: number): string;
  and: string;
  ready: string;
}

const EN_UNITS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
];

const ES_TWENTIES = [
  'veinte',
  'veintiuno',
  'veintidós',
  'veintitrés',
  'veinticuatro',
  'veinticinco',
  'veintiséis',
  'veintisiete',
  'veintiocho',
  'veintinueve',
];

const LANGUAGES: Readonly<Record<CallLanguage, LanguageWords>> = {
  en: {
    label: 'English',
    englishName: 'English',
    defaultTag: 'en-US',
    units: EN_UNITS,
    tens: ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty'],
    compound: (t, o) => `${LANGUAGES.en.tens[t]}-${EN_UNITS[o]}`,
    and: 'and',
    ready: 'ready',
  },
  es: {
    label: 'Español',
    englishName: 'Spanish',
    defaultTag: 'es-ES',
    units: [
      'cero',
      'uno',
      'dos',
      'tres',
      'cuatro',
      'cinco',
      'seis',
      'siete',
      'ocho',
      'nueve',
      'diez',
      'once',
      'doce',
      'trece',
      'catorce',
      'quince',
      'dieciséis',
      'diecisiete',
      'dieciocho',
      'diecinueve',
      'veinte',
    ],
    tens: ['', 'diez', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta'],
    compound: (t, o) =>
      t === 2 ? ES_TWENTIES[o] : `${LANGUAGES.es.tens[t]} y ${LANGUAGES.es.units[o]}`,
    and: 'y',
    ready: 'listos',
  },
  fr: {
    label: 'Français',
    englishName: 'French',
    defaultTag: 'fr-FR',
    units: [
      'zéro',
      'un',
      'deux',
      'trois',
      'quatre',
      'cinq',
      'six',
      'sept',
      'huit',
      'neuf',
      'dix',
      'onze',
      'douze',
      'treize',
      'quatorze',
      'quinze',
      'seize',
      'dix-sept',
      'dix-huit',
      'dix-neuf',
      'vingt',
    ],
    tens: ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'],
    compound: (t, o) =>
      o === 1
        ? `${LANGUAGES.fr.tens[t]} et un`
        : `${LANGUAGES.fr.tens[t]}-${LANGUAGES.fr.units[o]}`,
    and: 'et',
    ready: 'prêts',
  },
  de: {
    label: 'Deutsch',
    englishName: 'German',
    defaultTag: 'de-DE',
    units: [
      'null',
      'eins',
      'zwei',
      'drei',
      'vier',
      'fünf',
      'sechs',
      'sieben',
      'acht',
      'neun',
      'zehn',
      'elf',
      'zwölf',
      'dreizehn',
      'vierzehn',
      'fünfzehn',
      'sechzehn',
      'siebzehn',
      'achtzehn',
      'neunzehn',
      'zwanzig',
    ],
    tens: ['', 'zehn', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig'],
    // "einundzwanzig": the unit comes first, and "eins" loses its "s".
    compound: (t, o) => `${o === 1 ? 'ein' : LANGUAGES.de.units[o]}und${LANGUAGES.de.tens[t]}`,
    and: 'und',
    ready: 'fertig',
  },
  nl: {
    label: 'Nederlands',
    englishName: 'Dutch',
    defaultTag: 'nl-NL',
    units: [
      'nul',
      'een',
      'twee',
      'drie',
      'vier',
      'vijf',
      'zes',
      'zeven',
      'acht',
      'negen',
      'tien',
      'elf',
      'twaalf',
      'dertien',
      'veertien',
      'vijftien',
      'zestien',
      'zeventien',
      'achttien',
      'negentien',
      'twintig',
    ],
    tens: ['', 'tien', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig'],
    // "eenentwintig", but "tweeëntwintig": a trema where two e's would run together.
    compound: (t, o) => {
      const unit = LANGUAGES.nl.units[o];
      return `${unit}${unit.endsWith('e') ? 'ën' : 'en'}${LANGUAGES.nl.tens[t]}`;
    },
    and: 'en',
    ready: 'klaar',
  },
  it: {
    label: 'Italiano',
    englishName: 'Italian',
    defaultTag: 'it-IT',
    units: [
      'zero',
      'uno',
      'due',
      'tre',
      'quattro',
      'cinque',
      'sei',
      'sette',
      'otto',
      'nove',
      'dieci',
      'undici',
      'dodici',
      'tredici',
      'quattordici',
      'quindici',
      'sedici',
      'diciassette',
      'diciotto',
      'diciannove',
      'venti',
    ],
    tens: ['', 'dieci', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta'],
    // "ventuno", "trentotto": the tens lose their vowel before uno and otto;
    // a final "tre" is stressed, "ventitré".
    compound: (t, o) => {
      const tens = LANGUAGES.it.tens[t];
      if (o === 1 || o === 8) return `${tens.slice(0, -1)}${LANGUAGES.it.units[o]}`;
      return `${tens}${o === 3 ? 'tré' : LANGUAGES.it.units[o]}`;
    },
    and: 'e',
    ready: 'pronti',
  },
  pt: {
    label: 'Português',
    englishName: 'Portuguese',
    defaultTag: 'pt-BR',
    units: [
      'zero',
      'um',
      'dois',
      'três',
      'quatro',
      'cinco',
      'seis',
      'sete',
      'oito',
      'nove',
      'dez',
      'onze',
      'doze',
      'treze',
      'catorze',
      'quinze',
      'dezesseis',
      'dezessete',
      'dezoito',
      'dezenove',
      'vinte',
    ],
    tens: ['', 'dez', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta'],
    compound: (t, o) => `${LANGUAGES.pt.tens[t]} e ${LANGUAGES.pt.units[o]}`,
    and: 'e',
    ready: 'prontos',
  },
};

/** The number word for 0..64 (the largest phrase length): 5 → "cinco", 21 → "einundzwanzig". */
export function numberWordIn(n: number, language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  if (!Number.isInteger(n) || n < 0 || n > 64) {
    throw new RangeError(`numberWord supports integers 0..64, got ${n}`);
  }
  const words = LANGUAGES[language];
  if (n <= 20) return words.units[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return ones === 0 ? words.tens[tens] : words.compound(tens, ones);
}

/** The counting "and": "and", "y", "et", "und", "en", "e". */
export function andWordIn(language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  return LANGUAGES[language].and;
}

/** "ready" of the "ready, and" count-off. */
export function readyWordIn(language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  return LANGUAGES[language].ready;
}

/** A call spoken in `language`: 5 → "cinco", 2.5 → "dos y". */
export function callWordsIn(call: number, language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  const whole = numberWordIn(Math.floor(call), language);
  return Number.isInteger(call) ? whole : `${whole} ${andWordIn(language)}`;
}

/**
 * The speech language tag for calls in `language`: the phone's own variety
 * when the phone is set to that language ("es-MX" on a Mexican phone), else a
 * default ("es-ES").
 */
export function speechTagFor(language: CallLanguage, deviceLocale: string | undefined): string {
  const [lang = '', region] = (deviceLocale ?? '').trim().replace(/_/g, '-').split('-');
  if (lang.toLowerCase() === language) {
    return region && region.length === 2 ? `${language}-${region.toUpperCase()}` : language;
  }
  return LANGUAGES[language].defaultTag;
}

/** What the voice test says: the number five. */
export function voiceTestPhraseIn(language: CallLanguage = DEFAULT_CALL_LANGUAGE): string {
  return numberWordIn(5, language);
}

/**
 * The note under "Calls in", or null for English: what's said in the
 * language and what isn't.
 */
export function callLanguageNote(language: CallLanguage): string | null {
  if (language === 'en') return null;
  const five = numberWordIn(5, language);
  const twoAnd = callWordsIn(2.5, language);
  return (
    `Calls and the count-off are said in ${LANGUAGES[language].englishName} ` +
    `(“${five}”, “${twoAnd}”); rotation names and your own count-off words as written.`
  );
}
