/**
 * Sounds a custom preset can keep: the clicks and the spoken count-off.
 *
 * Presets set the drill (tempo, phrase, calls) and leave the sound options
 * personal. Some drills come with their own sound, though: a captain's
 * "ready set" count-off for one routine, the quiet "and" clicks for a drill
 * full of "and" catches, no accent for a straight-time warm-up. "Keep
 * sounds" saves those with the preset, and applying the preset brings them
 * back.
 *
 * Kept: the count-1 accent, the "and" clicks, the count-off (on/off, its
 * pattern and the performer's own words). Never kept: the voice and its
 * speed (a voice belongs to one phone) and the haptics (how a performer
 * wants to feel the cues doesn't change with the drill).
 *
 * Pure, no React. Stored data is untrusted: `parseStoredPresetSounds` never
 * throws and returns undefined for anything it can't use.
 */

import {
  CountOffPattern,
  countOffPatternLabel,
  formatCountOffWords,
  isCountOffPattern,
  parseStoredCountOffWords,
} from './countIn';
import type { CueOptions } from './practice';

export interface PresetSounds {
  accentDownbeat: boolean;
  andClicks: boolean;
  countOff: boolean;
  countOffPattern: CountOffPattern;
  countOffWords: string[];
}

type SoundCue = Pick<
  Required<CueOptions>,
  'accentDownbeat' | 'andClicks' | 'countOff' | 'countOffPattern' | 'countOffWords'
>;

/** The sounds a preset saved from these cue options keeps. */
export function presetSoundsOf(cue: SoundCue): PresetSounds {
  return {
    accentDownbeat: cue.accentDownbeat,
    andClicks: cue.andClicks,
    countOff: cue.countOff,
    countOffPattern: cue.countOffPattern,
    countOffWords: [...cue.countOffWords],
  };
}

/**
 * True when the two sound the same in practice: the pattern only matters
 * with the count-off on, and the words only with the "Your words" pattern.
 */
export function samePresetSounds(a: PresetSounds, b: PresetSounds): boolean {
  if (a.accentDownbeat !== b.accentDownbeat || a.andClicks !== b.andClicks) return false;
  if (a.countOff !== b.countOff) return false;
  if (!a.countOff) return true;
  if (a.countOffPattern !== b.countOffPattern) return false;
  if (a.countOffPattern !== 'custom') return true;
  return (
    a.countOffWords.length === b.countOffWords.length &&
    a.countOffWords.every((w, i) => w === b.countOffWords[i])
  );
}

/** Cue options with a preset's sounds applied; everything else is left alone. */
export function applyPresetSounds<C extends SoundCue>(cue: C, sounds: PresetSounds): C {
  return {
    ...cue,
    accentDownbeat: sounds.accentDownbeat,
    andClicks: sounds.andClicks,
    countOff: sounds.countOff,
    countOffPattern: sounds.countOffPattern,
    countOffWords: [...sounds.countOffWords],
  };
}

/** Added to a preset's description when it keeps its sounds. */
export const PRESET_SOUNDS_DESCRIPTION = 'keeps its sounds';

/**
 * What the sounds are, for the note under the presets: "Accent on 1, "and"
 * clicks, count-off "ready set"".
 */
export function describePresetSounds(sounds: PresetSounds): string {
  const parts = [
    sounds.accentDownbeat ? 'Accent on 1' : 'No accent',
    ...(sounds.andClicks ? ['“and” clicks'] : []),
    !sounds.countOff
      ? 'no count-off'
      : `count-off “${
          sounds.countOffPattern === 'custom'
            ? formatCountOffWords(sounds.countOffWords)
            : countOffPatternLabel(sounds.countOffPattern)
        }”`,
  ];
  return parts.join(', ');
}

/** The "Keep sounds" switch's label and the note under it in the save form. */
export const KEEP_SOUNDS_LABEL = 'Keep the sounds too';
export function keepSoundsNote(cue: SoundCue): string {
  return `${describePresetSounds(presetSoundsOf(cue))}. Applying the preset brings them back; the voice and haptics stay yours.`;
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Sounds from stored JSON, or undefined when they're missing or broken (the drill still loads). */
export function parseStoredPresetSounds(raw: unknown): PresetSounds | undefined {
  if (!isObject(raw)) return undefined;
  const { accentDownbeat, andClicks, countOff, countOffPattern, countOffWords } = raw;
  if (
    typeof accentDownbeat !== 'boolean' ||
    typeof andClicks !== 'boolean' ||
    typeof countOff !== 'boolean' ||
    !isCountOffPattern(countOffPattern)
  )
    return undefined;
  const words = parseStoredCountOffWords(countOffWords);
  // "Your words" with no words would speak nothing: that preset's sounds are broken.
  if (countOffPattern === 'custom' && words.length === 0) return undefined;
  return { accentDownbeat, andClicks, countOff, countOffPattern, countOffWords: words };
}
