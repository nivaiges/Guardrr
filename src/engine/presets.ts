/**
 * Practice presets: one-tap starting points for the settings screen.
 *
 * A preset sets the tempo and the toss settings (phrase, lead counts, calls,
 * repeats). Sound options (accent, "and" clicks) are personal and left alone,
 * unless a preset of your own was saved with "Keep the sounds too"; so is the
 * streak goal, unless it was saved with "Keep the goal too".
 * Every preset is valid by construction (checked in the tests), and
 * `matchingPreset` tells the UI which preset, if any, the current settings
 * still equal — editing any field afterwards simply "un-selects" it.
 *
 * The one exception: a preset of your own saved with "Say calls as:
 * Rotations" keeps its rotation map, because how many counts a quad takes
 * changes with the tempo the preset sets (see rotations.ts).
 */

import { TossSettings } from './announce';
import { PresetRound, applyPresetRound } from './presetGoal';
import { PresetSounds, applyPresetSounds } from './presetSounds';
import { RotationMap } from './rotations';
import { PracticeSettings, QUADS_TOSS_SETTINGS } from './storedSettings';
import type { StreakGoal } from './streakGoal';

export interface PracticePreset {
  id: string;
  name: string;
  /** One line for the settings screen. */
  description: string;
  bpm: number;
  toss: TossSettings;
  /**
   * Custom presets saved with calls said as rotations: the counts each name
   * is caught on at this tempo. Applying the preset says calls by name with
   * this map. Absent: applying leaves how calls are said alone.
   */
  rotationMap?: RotationMap;
  /**
   * Custom presets saved with "Keep the sounds too": the clicks and the
   * count-off (see presetSounds.ts). Applying the preset sets them. Absent:
   * applying leaves the sounds alone.
   */
  sounds?: PresetSounds;
  /**
   * Custom presets that keep their streak goal (see presetGoal.ts); a count
   * of 0 turns the goal off. Absent: applying leaves the goal alone.
   */
  goal?: StreakGoal;
  /**
   * Tosses in a set kept with the goal (0 = no set; see presetGoal.ts).
   * Absent (no goal kept, or saved before sets): applying leaves the set alone.
   */
  set?: number;
  /**
   * The rest between sets and the number of sets kept with the set (see
   * presetGoal.ts). Absent (no set kept, or saved before rounds): applying
   * leaves the rest and the number of sets alone.
   */
  round?: PresetRound;
}

export const PRACTICE_PRESETS: readonly PracticePreset[] = [
  {
    id: 'quads-155',
    name: 'Quads 155',
    description: 'Quads at 155: calls 3 to 5 with the "and"s (3&, 4&)',
    bpm: 155,
    toss: QUADS_TOSS_SETTINGS,
  },
  {
    id: 'standard-16',
    name: 'Standard 16',
    description: 'Calls 1–7, spoken on the "5" of 5-6-7-8',
    bpm: 120,
    toss: {
      phraseLength: 16,
      leadCounts: 4,
      allowedTossCounts: [1, 2, 3, 4, 5, 6, 7],
      allowRepeats: true,
    },
  },
  {
    id: 'quick-8',
    name: 'Quick 8',
    description: 'A toss every 8 counts, calls 2–5',
    bpm: 120,
    toss: {
      phraseLength: 8,
      leadCounts: 4,
      allowedTossCounts: [2, 3, 4, 5],
      allowRepeats: true,
    },
  },
  {
    id: 'singles-doubles',
    name: 'Singles & doubles',
    description: 'Short tosses 2–4 incl. "and" catches (2&, 3&), no repeats',
    bpm: 112,
    toss: {
      phraseLength: 8,
      leadCounts: 4,
      allowedTossCounts: [2, 2.5, 3, 3.5, 4],
      allowRepeats: false,
    },
  },
  {
    id: 'big-tosses',
    name: 'Big tosses',
    description: 'Long air time: calls 5–8, called a full 8 counts early',
    bpm: 108,
    toss: {
      phraseLength: 16,
      leadCounts: 8,
      allowedTossCounts: [5, 6, 7, 8],
      allowRepeats: false,
    },
  },
  {
    id: 'slow-32',
    name: 'Slow 32',
    description: 'Lots of recovery time between tosses, calls 1–7',
    bpm: 96,
    toss: {
      phraseLength: 32,
      leadCounts: 8,
      allowedTossCounts: [1, 2, 3, 4, 5, 6, 7],
      allowRepeats: true,
    },
  },
];

export function presetById(id: string): PracticePreset | undefined {
  return PRACTICE_PRESETS.find((p) => p.id === id);
}

/**
 * Settings with the preset applied; sound options and the streak goal are
 * kept. A preset with a rotation map also turns on "Say calls as: Rotations"
 * with that map, a preset that keeps its sounds sets the clicks and the
 * count-off, and one that keeps its goal sets the streak goal (and the toss
 * set, when it keeps one, with the rest, number of sets and build-up step
 * kept with it).
 */
export function applyPreset(settings: PracticeSettings, preset: PracticePreset): PracticeSettings {
  let cue = settings.cue;
  if (preset.rotationMap)
    cue = { ...cue, callNaming: 'rotations' as const, rotationMap: { ...preset.rotationMap } };
  if (preset.sounds) cue = applyPresetSounds(cue, preset.sounds);
  return {
    ...settings,
    bpm: preset.bpm,
    toss: { ...preset.toss, allowedTossCounts: [...preset.toss.allowedTossCounts] },
    cue,
    ...(preset.goal ? { streakGoal: { ...preset.goal } } : {}),
    ...(preset.goal && preset.set !== undefined ? { tossSet: preset.set } : {}),
    ...(preset.goal && preset.set !== undefined && preset.round
      ? applyPresetRound(preset.round)
      : {}),
  };
}

function sameCalls(a: readonly number[], b: readonly number[]): boolean {
  const sa = [...new Set(a)].sort((x, y) => x - y);
  const sb = [...new Set(b)].sort((x, y) => x - y);
  return sa.length === sb.length && sa.every((n, i) => n === sb[i]);
}

/** True when two toss settings describe the same drill (call order doesn't matter). */
export function sameTossSettings(a: TossSettings, b: TossSettings): boolean {
  return (
    a.phraseLength === b.phraseLength &&
    a.leadCounts === b.leadCounts &&
    a.allowRepeats === b.allowRepeats &&
    sameCalls(a.allowedTossCounts, b.allowedTossCounts)
  );
}

/** True when the toss settings equal the preset's (call order doesn't matter). */
export function tossMatchesPreset(toss: TossSettings, preset: PracticePreset): boolean {
  return sameTossSettings(toss, preset.toss);
}

/**
 * The preset the settings currently match, if any. Tempo is ignored, so
 * nudging the BPM (or tap tempo) keeps the preset highlighted.
 */
export function matchingPreset(settings: PracticeSettings): PracticePreset | null {
  return PRACTICE_PRESETS.find((p) => tossMatchesPreset(settings.toss, p)) ?? null;
}
