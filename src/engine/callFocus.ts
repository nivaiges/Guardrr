/**
 * "Call the ones I drop more often": the random call leans towards the calls
 * the performer drops, so practice time goes where it's needed.
 *
 * The evidence is what the app already knows: the Drop button, in the running
 * session and in the last sessions saved in History. Only tosses at about the
 * same tempo count, because a "5" at 155 BPM is a different toss (less air
 * time) than a "5" at 120. Every call keeps coming up, the dropped ones just
 * more often, and a call caught again drifts back to normal.
 *
 * Pure and framework-free: the practice session asks for the weights each
 * time a call is picked.
 */

import { SessionRecord } from './history';
import { TEMPO_GROUP_SPAN_BPM, narrowSession } from './historyFilter';
import { CallNameOptions, statsLabelForCall } from './practice';
import { CallWeight } from './random';
import { SessionStats } from './stats';

/** How many saved sessions near the tempo count (the latest ones). */
export const FOCUS_SESSIONS = 10;

/** A call dropped FOCUS_FULL_RATE of the time or more comes up this many times as often. */
export const FOCUS_MAX_WEIGHT = 3;

/** Drop rate at which a call gets the full weight. */
export const FOCUS_FULL_RATE = 0.4;

/**
 * Catches assumed for every call on top of the real tosses, so a single drop
 * of a call tossed once or twice doesn't take over the practice.
 */
export const FOCUS_PRIOR_CATCHES = 4;

/** Weights below this round to "as often as the others" and aren't listed. */
const FOCUS_LISTED_WEIGHT = 1.25;

/** Most calls named in the note. */
const FOCUS_LISTED_CALLS = 3;

/** Tosses and drops of each call, keyed by call like SessionStats.timesCalled. */
export interface DropEvidence {
  called: Readonly<Record<string, number>>;
  dropped: Readonly<Record<string, number>>;
}

/** The session being practiced right now (not in History yet, or an older copy of it is). */
export interface RunningSession {
  stats: SessionStats;
  /** Its start time, the identity of its History record. */
  startedAt: number | null;
}

const nearTempo = (a: number, b: number) => Math.abs(a - b) <= TEMPO_GROUP_SPAN_BPM;

/**
 * Tosses and drops near `bpm`: the last FOCUS_SESSIONS saved sessions played
 * there (only the matching drills of a mixed session) plus the running one.
 * A running session may already be saved (the app saves it when it leaves the
 * screen, and Resume continues it), so its record is skipped, not counted twice.
 *
 * @param history saved sessions, newest first.
 */
export function dropEvidence(
  history: readonly SessionRecord[],
  bpm: number,
  running: RunningSession | null = null,
): DropEvidence {
  const called: Record<string, number> = {};
  const dropped: Record<string, number> = {};
  const add = (part: {
    timesCalled: Readonly<Record<string, number>>;
    timesDropped: Readonly<Record<string, number>>;
  }) => {
    for (const [k, n] of Object.entries(part.timesCalled)) called[k] = (called[k] ?? 0) + n;
    for (const [k, n] of Object.entries(part.timesDropped)) dropped[k] = (dropped[k] ?? 0) + n;
  };
  let sessions = 0;
  for (const record of history) {
    if (sessions === FOCUS_SESSIONS) break;
    if (running && record.startedAt === running.startedAt) continue;
    const near = narrowSession(record, (drill) => nearTempo(drill.bpm, bpm));
    if (!near) continue;
    add(near);
    sessions++;
  }
  if (running) {
    const { stats } = running;
    if (stats.parts) stats.parts.filter((p) => nearTempo(p.bpm, bpm)).forEach(add);
    else add(stats);
  }
  return { called, dropped };
}

/**
 * How often a call should come up: 1 for one that isn't dropped, rising with
 * its drop rate to FOCUS_MAX_WEIGHT at FOCUS_FULL_RATE.
 */
export function focusWeight(call: number, { called, dropped }: DropEvidence): number {
  const key = String(call);
  const tosses = called[key] ?? 0;
  const drops = Math.min(dropped[key] ?? 0, tosses);
  const rate = drops / (tosses + FOCUS_PRIOR_CATCHES);
  return 1 + (FOCUS_MAX_WEIGHT - 1) * Math.min(1, rate / FOCUS_FULL_RATE);
}

/** The weights for the picker (see PickOptions.weight). */
export function focusWeights(evidence: DropEvidence): CallWeight {
  return (call) => focusWeight(call, evidence);
}

/**
 * The allowed calls that come up noticeably more often, most first, with how
 * many times as often as the allowed call that comes up least. (When every
 * call is dropped alike, none comes up more often than the others.)
 */
export function focusedCalls(
  allowed: readonly number[],
  evidence: DropEvidence,
): { call: number; weight: number }[] {
  const weighted = [...new Set(allowed)].map((call) => ({
    call,
    weight: focusWeight(call, evidence),
  }));
  const least = Math.min(...weighted.map((c) => c.weight));
  return weighted
    .map(({ call, weight }) => ({ call, weight: weight / least }))
    .filter((c) => c.weight >= FOCUS_LISTED_WEIGHT)
    .sort((a, b) => b.weight - a.weight || a.call - b.call);
}

/** "1.5×", "2×": to the nearest half, which is as exact as the guess behind it. */
const timesLabel = (weight: number) => `${Math.round(weight * 2) / 2}×`;

/**
 * Note under the setting: which calls come up more often right now and where
 * that comes from, or what is missing for it to do anything.
 */
export function callFocusNote(
  allowed: readonly number[],
  evidence: DropEvidence,
  bpm: number,
  names: CallNameOptions = {},
): string {
  if (new Set(allowed).size < 2) return 'Needs two or more calls to choose from.';
  const focused = focusedCalls(allowed, evidence);
  if (focused.length === 0) {
    const anyDropped = allowed.some((call) => (evidence.dropped[String(call)] ?? 0) > 0);
    return anyDropped
      ? `No call is dropped much more than the others around ${bpm} BPM, so each comes up about as often.`
      : `No drops marked around ${bpm} BPM yet, so every call comes up as often. Tap Drop when you drop one.`;
  }
  const listed = focused
    .slice(0, FOCUS_LISTED_CALLS)
    .map(({ call, weight }) => `${statsLabelForCall(call, names)} (${timesLabel(weight)})`);
  const more = focused.length - listed.length;
  return `More often now: ${listed.join(', ')}${more > 0 ? ` and ${more} more` : ''}. From your drops around ${bpm} BPM, lately.`;
}
