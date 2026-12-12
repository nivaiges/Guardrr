/**
 * Does the spoken call finish before the release?
 *
 * The call is spoken `leadCounts` counts before count 1, and the performer
 * needs to have heard all of it before letting go of the flag. At high tempos
 * with one or two lead counts and a slow voice, a two- or three-syllable call
 * ("seven and", "triple") can still be talking when count 1 arrives.
 *
 * TTS engines don't report how long an utterance will take before speaking
 * it, so this is an estimate from syllables: about four syllables a second
 * at rate 1.0 (a typical TTS speaking rate for short words), scaled by the
 * chosen voice rate. It deliberately leaves out the engine's start-up delay,
 * which differs per phone and still has to be measured on device; the
 * estimate is for warning about combinations that can't work, not for timing.
 *
 * Pure, no React.
 */

import { TossSettings, tossCountsThatFit } from './announce';
import { CallLanguage, DEFAULT_CALL_LANGUAGE } from './callWords';
import { CallNameOptions, speechTextForCall } from './practice';
import { normalizeTossCounts } from './random';
import { msPerCount } from './timing';
import { VOICE_RATE_OPTIONS, voiceRateLabel } from './voiceRate';

/** Milliseconds per syllable at voice rate 1.0 (about 4 syllables a second). */
export const MS_PER_SYLLABLE = 250;

/**
 * Syllables in the words a call can be said with: number words (calls go up
 * to 32, count-off words up to 8), "and", and the rotation names. Other words
 * fall back to counting vowel groups.
 */
const KNOWN_SYLLABLES: Readonly<Record<string, number>> = {
  zero: 2,
  one: 1,
  two: 1,
  three: 1,
  four: 1,
  five: 1,
  six: 1,
  seven: 2,
  eight: 1,
  nine: 1,
  ten: 1,
  eleven: 3,
  twelve: 1,
  thirteen: 2,
  fourteen: 2,
  fifteen: 2,
  sixteen: 2,
  seventeen: 3,
  eighteen: 2,
  nineteen: 2,
  twenty: 2,
  thirty: 2,
  forty: 2,
  fifty: 2,
  sixty: 2,
  and: 1,
  single: 2,
  double: 2,
  triple: 2,
  quad: 1,
  quads: 1,
  fives: 1,
  sixes: 2,
};

/**
 * Rough syllable count for a word not in the table: vowel groups, at least 1.
 * Accented vowels count ("dieciséis", "fünf"); a trema starts a new syllable
 * ("tweeëntwintig" → 4).
 */
function guessSyllables(word: string, language: CallLanguage): number {
  const w = word.toLowerCase();
  const groups = w.match(/[ëï]|[aeiouyáéíóúàèìòùâêîôûäöü]+/g)?.length ?? 0;
  // A silent final "e" ("cue", "quatre") doesn't add one, unless it's the
  // only vowel. Spanish, German, Dutch, Italian and Portuguese say it
  // ("siete", "sette", "sete"; "fertig" has none).
  const silentFinalE = language === 'en' || language === 'fr';
  const silentE = silentFinalE && /[^aeiouy]e$/.test(w) && groups > 1 ? 1 : 0;
  return Math.max(1, groups - silentE);
}

/**
 * Syllables in a spoken phrase: "seven and" → 3, "twenty-one" → 3,
 * "veintisiete" → 4 (in Spanish).
 */
export function syllablesIn(text: string, language: CallLanguage = DEFAULT_CALL_LANGUAGE): number {
  return text
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((w) => w.length > 0)
    .reduce(
      (sum, w) =>
        sum + ((language === 'en' ? KNOWN_SYLLABLES[w] : undefined) ?? guessSyllables(w, language)),
      0,
    );
}

/** About how long the voice takes to say `text` at `rate` (1.0 = normal). */
export function estimatedSpeechMs(
  text: string,
  rate: number,
  language: CallLanguage = DEFAULT_CALL_LANGUAGE,
): number {
  if (!(rate > 0)) throw new RangeError(`voice rate must be > 0, got ${rate}`);
  return Math.round((syllablesIn(text, language) * MS_PER_SYLLABLE) / rate);
}

/** Time from the spoken call to the release (count 1), in ms. */
export function callLeadMs(bpm: number, leadCounts: number): number {
  return leadCounts * msPerCount(bpm);
}

export interface CallTooLongWarning {
  code: 'call-too-long';
  /** The longest call to say (the first one, on a tie). */
  call: number;
  /** What the voice says for it ("seven and", "triple"). */
  spoken: string;
  /** Estimated time to say it. */
  speechMs: number;
  /** Time between the call and the release. */
  leadMs: number;
  /** Fewest lead counts that leave room for it (may exceed the phrase). */
  leadCountsNeeded: number;
  /** The slowest offered voice speed that fits, if a faster one than now would. */
  fasterRate: number | null;
  /** The current voice speed. */
  rate: number;
  /** Lead counts can't go past the phrase length. */
  phraseLength: number;
}

/**
 * A warning when the longest allowed call is estimated to still be talking
 * at the release, or null when every call fits.
 */
export function callTooLongWarning(
  settings: TossSettings,
  bpm: number,
  rate: number,
  names: CallNameOptions = {},
): CallTooLongWarning | null {
  const calls = tossCountsThatFit(
    normalizeTossCounts(settings.allowedTossCounts),
    settings.phraseLength,
  );
  if (calls.length === 0) return null;
  let longest = calls[0];
  const language = names.callLanguage ?? DEFAULT_CALL_LANGUAGE;
  let longestSyllables = syllablesIn(speechTextForCall(longest, names), language);
  for (const call of calls.slice(1)) {
    const s = syllablesIn(speechTextForCall(call, names), language);
    if (s > longestSyllables) {
      longest = call;
      longestSyllables = s;
    }
  }
  const spoken = speechTextForCall(longest, names);
  const speechMs = estimatedSpeechMs(spoken, rate, language);
  const leadMs = callLeadMs(bpm, settings.leadCounts);
  if (speechMs <= leadMs) return null;
  const fasterRate =
    VOICE_RATE_OPTIONS.map((o) => o.rate)
      .filter((r) => r > rate)
      .sort((a, b) => a - b)
      .find((r) => estimatedSpeechMs(spoken, r, language) <= leadMs) ?? null;
  return {
    code: 'call-too-long',
    call: longest,
    spoken,
    speechMs,
    leadMs,
    leadCountsNeeded: Math.ceil(speechMs / msPerCount(bpm)),
    fasterRate,
    rate,
    phraseLength: settings.phraseLength,
  };
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

/** The sentence the settings page shows. */
export function describeCallTooLong(w: CallTooLongWarning): string {
  const fixes: string[] = [];
  if (w.leadCountsNeeded <= w.phraseLength) {
    fixes.push(`call ${w.leadCountsNeeded} counts before the release`);
  }
  if (w.fasterRate !== null) fixes.push(`pick the ${voiceRateLabel(w.fasterRate)} voice`);
  else fixes.push('slow the tempo');
  return (
    `“${w.spoken}” takes about ${seconds(w.speechMs)} to say at ${voiceRateLabel(w.rate)}, ` +
    `but the release comes ${seconds(w.leadMs)} after the call. ` +
    `To hear it all before you let go, ${fixes.join(' or ')}.`
  );
}
