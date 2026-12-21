/**
 * The streak goal a custom preset can keep.
 *
 * Presets set the drill (tempo, phrase, calls) and leave the streak goal
 * alone, like the sounds (see presetSounds.ts). Performers who set a goal per
 * drill ("10 in a row on the quads, then stop; no goal for the warm-up") can
 * keep it with the preset, and applying the preset sets it.
 *
 * "No goal" can be kept too, so a warm-up preset turns the goal off. It's
 * only offered once a goal is in use somewhere (`canKeepGoal`): performers
 * who never set one don't see the option.
 *
 * "The goal" is the whole Settings → Goal section: the streak goal and the
 * toss set (tossSet.ts). A preset kept with its goal since sets came along
 * also keeps its set ("20 tosses on the quads, a set of 10 for the warm-up"),
 * 0 for none; presets saved before that keep only the streak goal, and
 * applying one leaves the set alone.
 *
 * Pure, no React. Stored data is untrusted: `parseStoredPresetGoal` never
 * throws and returns undefined for anything it can't use.
 */

import { STREAK_GOAL_OPTIONS, StreakGoal } from './streakGoal';
import { TOSS_SET_OPTIONS } from './tossSet';

/** True when the two goals do the same: "stop" only matters with a goal set. */
export function samePresetGoal(a: StreakGoal, b: StreakGoal): boolean {
  return a.count === b.count && (a.count === 0 || a.stop === b.stop);
}

/** True when a preset keeping `set` (undefined: none kept) would change the current set. */
export function presetSetDiffers(set: number | undefined, current: number): boolean {
  return set !== undefined && set !== current;
}

/**
 * The line under the presets: "10 in a row, then stop", "10 in a row",
 * "10 in a row · set of 20", "set of 20" or "none".
 */
export function describePresetGoal(goal: StreakGoal, set = 0): string {
  const parts = [
    ...(goal.count > 0 ? [`${goal.count} in a row${goal.stop ? ', then stop' : ''}`] : []),
    ...(set > 0 ? [`set of ${set}`] : []),
  ];
  return parts.length > 0 ? parts.join(' · ') : 'none';
}

/** Added to a preset's description when it keeps its goal. */
export const PRESET_GOAL_DESCRIPTION = 'keeps its goal';

/** Whether to offer keeping the goal: a streak goal or a set is on, or a preset already keeps one. */
export function canKeepGoal(
  goal: StreakGoal,
  presets: readonly { readonly goal?: StreakGoal }[],
  set = 0,
): boolean {
  return goal.count > 0 || set > 0 || presets.some((p) => p.goal !== undefined);
}

/** The switch in the save form, and the note under it when it's on. */
export const KEEP_GOAL_LABEL = 'Keep the goal too';
export function keepGoalNote(goal: StreakGoal, set = 0): string {
  if (goal.count === 0 && set === 0)
    return 'No streak goal, no set. Applying the preset turns both off.';
  const streak = goal.count === 0 ? 'No streak goal' : describePresetGoal(goal);
  const tosses = set > 0 ? `set of ${set}` : 'no set';
  return `${streak}; ${tosses}. Applying the preset sets both.`;
}

/** The link that adds the current goal (and set) to a preset saved without one. */
export function keepGoalLinkText(goal: StreakGoal, set = 0): string {
  if (goal.count === 0 && set === 0) return 'Keep “no goal”';
  return `Keep goal: ${describePresetGoal({ count: goal.count, stop: false }, set).replace(' · ', ', ')}`;
}

/** A goal from stored JSON, or undefined when it's missing or broken (the drill still loads). */
export function parseStoredPresetGoal(raw: unknown): StreakGoal | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { count, stop } = raw as Record<string, unknown>;
  if (typeof count !== 'number' || !STREAK_GOAL_OPTIONS.includes(count)) return undefined;
  if (typeof stop !== 'boolean') return undefined;
  return { count, stop };
}

/** A kept set from stored JSON, or undefined when it's missing or not an option. */
export function parseStoredPresetSet(raw: unknown): number | undefined {
  return typeof raw === 'number' && TOSS_SET_OPTIONS.includes(raw) ? raw : undefined;
}
