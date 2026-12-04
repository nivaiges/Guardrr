/**
 * What the voice list shows: novelty voices tucked away, and a search box
 * once the list gets long.
 *
 * An iPhone lists every English voice it has, including Apple's novelty
 * voices ("Bubbles", "Zarvox", "Bad News", "Cellos" …): they sing, whisper or
 * gargle the words, so none of them can say "three and" on time. With a few
 * downloaded voices on top the list easily passes 40 rows. So the list hides
 * the novelty voices behind one "Show N novelty voices" row (the chosen voice
 * always stays visible, even if it's one of them), and offers a search field
 * when there are more voices than fit on screen.
 *
 * Pure and framework-free: the picker keeps the query and the toggle in its
 * own state (nothing is saved).
 */

import { VoiceInfo, voiceLabel } from './voices';

/**
 * Apple's novelty voices (macOS / iOS "speech synthesis" voices that sing,
 * whisper or play an effect), compared without spaces or case. The plain old
 * MacinTalk voices (Fred, Kathy, Junior, Ralph) speak normally and stay.
 */
export const NOVELTY_VOICE_NAMES: readonly string[] = [
  'albert',
  'badnews',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'goodnews',
  'hysterical',
  'jester',
  'organ',
  'pipeorgan',
  'princess',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
];

const squash = (s: string) => s.replace(/[\s_-]+/g, '').toLowerCase();

/**
 * Whether a voice is one of Apple's novelty voices. Only Apple identifiers
 * count (on iOS "com.apple.speech.synthesis.voice.Bubbles"; on the web the
 * identifier is just the name), so an Android voice that happened to be
 * called "Organ" wouldn't be hidden.
 */
export function isNoveltyVoice(v: VoiceInfo): boolean {
  const apple = /^com\.apple\./i.test(v.identifier) || v.identifier.trim() === v.name.trim();
  return apple && NOVELTY_VOICE_NAMES.includes(squash(v.name));
}

/** More voices than this and the list offers a search field. */
export const VOICE_SEARCH_THRESHOLD = 8;

export interface VoiceListOptions {
  /** Text typed in the search field (ignored while the list is short). */
  query?: string;
  /** Whether the novelty voices are shown. */
  showNovelty?: boolean;
  /** The chosen voice: always listed, even if it's a novelty voice. */
  selected?: string | null;
}

export interface VoiceListView {
  /** Voices to list under "System default", in the order given. */
  shown: VoiceInfo[];
  /** Novelty voices this phone has (0 = no toggle row). */
  noveltyCount: number;
  /** Whether the search field is offered. */
  searchable: boolean;
  /** A search that matched nothing (the list says so). */
  noMatches: boolean;
}

/**
 * Whether a voice matches a search: every word typed appears in its label,
 * in any order ("uk enh" finds "Daniel (UK, enhanced)").
 */
export function voiceMatches(v: VoiceInfo, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const label = voiceLabel(v).toLowerCase();
  return words.every((w) => label.includes(w));
}

/**
 * The voices to list. A search looks through the novelty voices too (typing
 * "bubbles" finds it whether or not they're shown).
 */
export function voiceListView(
  voices: readonly VoiceInfo[],
  { query = '', showNovelty = false, selected = null }: VoiceListOptions = {},
): VoiceListView {
  const searchable = voices.length > VOICE_SEARCH_THRESHOLD;
  const searching = searchable && query.trim().length > 0;
  const noveltyCount = voices.filter(isNoveltyVoice).length;
  const shown = searching
    ? voices.filter((v) => voiceMatches(v, query))
    : voices.filter((v) => showNovelty || v.identifier === selected || !isNoveltyVoice(v));
  return { shown, noveltyCount, searchable, noMatches: searching && shown.length === 0 };
}

/** The toggle row at the end of the list. */
export function noveltyToggleLabel(count: number, showing: boolean): string {
  if (showing) return 'Hide novelty voices';
  return count === 1 ? 'Show 1 novelty voice' : `Show ${count} novelty voices`;
}

/** The note under a search that found nothing. */
export function noVoiceMatchText(query: string): string {
  return `No voice matches “${query.trim()}”.`;
}
