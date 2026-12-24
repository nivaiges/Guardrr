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
 * With a set comes the round (setRest.ts, setRounds.ts): the rest between
 * sets and how many sets. A preset kept with its goal since rounds came along
 * keeps those too, as `round` ("3 sets of 20, 1:00 rests"), but only when it
 * keeps a set: without a set there's no rest to keep, and the performer's
 * rest stays as it is for the next drill that has one. The number of sets is
 * only applied when the kept rest is on (it's hidden otherwise).
 *
 * Pure, no React. Stored data is untrusted: `parseStoredPresetGoal` never
 * throws and returns undefined for anything it can't use.
 */

import { SET_REST_OPTIONS, setRestLabel } from './setRest';
import { SET_COUNT_OPTIONS } from './setRounds';
import { STREAK_GOAL_OPTIONS, StreakGoal } from './streakGoal';
import { TOSS_SET_OPTIONS } from './tossSet';

/** The rest between sets and the number of sets (0 = no end) a preset keeps with its set. */
export interface PresetRound {
  rest: number;
  sets: number;
}

/**
 * The round a preset saved now keeps with its set, or undefined without a
 * set. The number of sets is 0 when there's no rest (it only counts with one).
 */
export function presetRoundOf(
  tossSet: number,
  setRest: number,
  setCount: number,
): PresetRound | undefined {
  if (tossSet <= 0) return undefined;
  return { rest: setRest, sets: setRest > 0 ? setCount : 0 };
}

/** True when a preset keeping `round` (undefined: none kept) would change the current round. */
export function presetRoundDiffers(
  round: PresetRound | undefined,
  setRest: number,
  setCount: number,
): boolean {
  if (!round) return false;
  return round.rest !== setRest || (round.rest > 0 && round.sets !== setCount);
}

/** The settings a kept round sets: the rest, and the number of sets when the rest is on. */
export function applyPresetRound(round: PresetRound): { setRest: number; setCount?: number } {
  return round.rest > 0 ? { setRest: round.rest, setCount: round.sets } : { setRest: 0 };
}

/** True when the two goals do the same: "stop" only matters with a goal set. */
export function samePresetGoal(a: StreakGoal, b: StreakGoal): boolean {
  return a.count === b.count && (a.count === 0 || a.stop === b.stop);
}

/** True when a preset keeping `set` (undefined: none kept) would change the current set. */
export function presetSetDiffers(set: number | undefined, current: number): boolean {
  return set !== undefined && set !== current;
}

/** "set of 20", "sets of 20, 1:00 rests" (no end) or "3 sets of 20, 1:00 rests". */
function describeSet(set: number, round?: PresetRound): string {
  if (!round || round.rest <= 0) return `set of ${set}`;
  const sets = round.sets > 0 ? `${round.sets} sets` : 'sets';
  return `${sets} of ${set}, ${setRestLabel(round.rest)} rests`;
}

/**
 * The line under the presets: "10 in a row, then stop", "10 in a row",
 * "10 in a row · set of 20", "set of 20", "3 sets of 20, 1:00 rests" or "none".
 */
export function describePresetGoal(goal: StreakGoal, set = 0, round?: PresetRound): string {
  const parts = [
    ...(goal.count > 0 ? [`${goal.count} in a row${goal.stop ? ', then stop' : ''}`] : []),
    ...(set > 0 ? [describeSet(set, round)] : []),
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
export function keepGoalNote(goal: StreakGoal, set = 0, round?: PresetRound): string {
  if (goal.count === 0 && set === 0)
    return 'No streak goal, no set. Applying the preset turns both off.';
  const streak = goal.count === 0 ? 'No streak goal' : describePresetGoal(goal);
  const tosses = set > 0 ? describeSet(set, round) : 'no set';
  return `${streak}; ${tosses}. Applying the preset sets both.`;
}

/** The link that adds the current goal (and set) to a preset saved without one. */
export function keepGoalLinkText(goal: StreakGoal, set = 0, round?: PresetRound): string {
  if (goal.count === 0 && set === 0) return 'Keep “no goal”';
  return `Keep goal: ${describePresetGoal({ count: goal.count, stop: false }, set, round).replace(' · ', ', ')}`;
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

/** A kept round from stored JSON, or undefined when it's missing or not on offer. */
export function parseStoredPresetRound(raw: unknown): PresetRound | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { rest, sets } = raw as Record<string, unknown>;
  if (typeof rest !== 'number' || !SET_REST_OPTIONS.includes(rest)) return undefined;
  if (typeof sets !== 'number' || !SET_COUNT_OPTIONS.includes(sets)) return undefined;
  return { rest, sets: rest > 0 ? sets : 0 };
}
