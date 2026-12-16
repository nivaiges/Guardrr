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
 * Pure, no React. Stored data is untrusted: `parseStoredPresetGoal` never
 * throws and returns undefined for anything it can't use.
 */

import { STREAK_GOAL_OPTIONS, StreakGoal } from './streakGoal';

/** True when the two goals do the same: "stop" only matters with a goal set. */
export function samePresetGoal(a: StreakGoal, b: StreakGoal): boolean {
  return a.count === b.count && (a.count === 0 || a.stop === b.stop);
}

/** The line under the presets: "10 in a row, then stop", "10 in a row" or "none". */
export function describePresetGoal(goal: StreakGoal): string {
  if (goal.count === 0) return 'none';
  return `${goal.count} in a row${goal.stop ? ', then stop' : ''}`;
}

/** Added to a preset's description when it keeps its goal. */
export const PRESET_GOAL_DESCRIPTION = 'keeps its goal';

/** Whether to offer keeping the goal: one is set, or a preset already keeps one. */
export function canKeepGoal(
  goal: StreakGoal,
  presets: readonly { readonly goal?: StreakGoal }[],
): boolean {
  return goal.count > 0 || presets.some((p) => p.goal !== undefined);
}

/** The switch in the save form, and the note under it when it's on. */
export const KEEP_GOAL_LABEL = 'Keep the goal too';
export function keepGoalNote(goal: StreakGoal): string {
  return goal.count === 0
    ? 'No goal. Applying the preset turns the streak goal off.'
    : `${describePresetGoal(goal)}. Applying the preset sets this goal.`;
}

/** The link that adds the current goal to a preset saved without one. */
export function keepGoalLinkText(goal: StreakGoal): string {
  return goal.count === 0 ? 'Keep “no goal”' : `Keep goal: ${goal.count} in a row`;
}

/** A goal from stored JSON, or undefined when it's missing or broken (the drill still loads). */
export function parseStoredPresetGoal(raw: unknown): StreakGoal | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { count, stop } = raw as Record<string, unknown>;
  if (typeof count !== 'number' || !STREAK_GOAL_OPTIONS.includes(count)) return undefined;
  if (typeof stop !== 'boolean') return undefined;
  return { count, stop };
}
