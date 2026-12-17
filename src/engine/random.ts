/**
 * Seedable random number generation and toss-count picking.
 * Pure and framework-free: no Math.random unless you ask for it.
 */

import { assertValidCall } from './calls';

/** A function returning a float in [0, 1), like Math.random. */
export type Rng = () => number;

/**
 * Mulberry32 — small, fast, deterministic 32-bit PRNG. Same seed → same
 * sequence, which makes practice sessions and tests reproducible.
 */
export function createRng(seed: number): Rng {
  if (!Number.isFinite(seed)) {
    throw new RangeError(`seed must be finite, got ${seed}`);
  }
  let state = Math.trunc(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh seed for a new session (the only impure helper here). */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

export interface RangeOptions {
  /** Also include the "and" calls between whole counts (2.5, 3.5, ...). */
  andCounts?: boolean;
}

/**
 * Inclusive range of calls, e.g. tossCountsInRange(1, 7) → [1..7];
 * with { andCounts: true }, tossCountsInRange(2, 3) → [2, 2.5, 3].
 */
export function tossCountsInRange(
  min: number,
  max: number,
  { andCounts = false }: RangeOptions = {},
): number[] {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) {
    throw new RangeError(`toss range must be integers with 1 <= min <= max, got ${min}..${max}`);
  }
  const step = andCounts ? 0.5 : 1;
  const out: number[] = [];
  for (let n = min; n <= max; n += step) out.push(n);
  return out;
}

/** De-duplicate and sort a user-provided toss-count set, rejecting bad values. */
export function normalizeTossCounts(counts: readonly number[]): number[] {
  for (const n of counts) assertValidCall(n);
  const unique = Array.from(new Set(counts)).sort((a, b) => a - b);
  if (unique.length === 0) {
    throw new RangeError('at least one toss count is required');
  }
  return unique;
}

/** How often a call should come up, relative to the others (1 = as often as any). */
export type CallWeight = (call: number) => number;

export interface PickOptions {
  /** The previous call, if any. */
  previous?: number;
  /** Whether the same count may be called twice in a row. Default true. */
  allowRepeats?: boolean;
  /** Relative chance of each call; omit for an even pick. */
  weight?: CallWeight;
}

/**
 * Pick a toss count from `allowed`: evenly, or in proportion to `weight`.
 * With allowRepeats=false the previous call is excluded — unless it's the
 * only option, in which case it is returned rather than failing. A weight
 * that isn't a positive number counts as 1, so no call is ever ruled out.
 */
export function pickTossCount(
  allowed: readonly number[],
  rng: Rng,
  { previous, allowRepeats = true, weight }: PickOptions = {},
): number {
  const pool = normalizeTossCounts(allowed);
  const candidates =
    !allowRepeats && previous !== undefined && pool.length > 1
      ? pool.filter((n) => n !== previous)
      : pool;
  const r = rng();
  if (weight) {
    const weights = candidates.map((n) => {
      const w = weight(n);
      return Number.isFinite(w) && w > 0 ? w : 1;
    });
    let left = r * weights.reduce((sum, w) => sum + w, 0);
    const at = weights.findIndex((w) => (left -= w) < 0);
    return candidates[at === -1 ? candidates.length - 1 : at];
  }
  const i = Math.min(candidates.length - 1, Math.floor(r * candidates.length));
  return candidates[i];
}
