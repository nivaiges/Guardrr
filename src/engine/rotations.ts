/**
 * Rotation names for calls: single, double, triple, quad.
 *
 * Guardrr's calls are counts ("catch on 5"), because that's what a metronome
 * can cue. Many guards, though, call tosses by how many times the equipment
 * turns in the air (see docs/colorguard-research.md). How many counts a
 * double takes depends on the performer, the height and the tempo, so the
 * performer maps each name to the count it's caught on, and the voice says
 * "double" instead of "two and" for that call. Calls without a name are
 * still spoken as counts.
 *
 * The default map is The DrillMaster's rifle exercise: a single caught on 2,
 * a double on "2 and", a triple on 3 and a quad on "3 and".
 *
 * Rifle and sabre go further: "fives" and "sixes" (five and six rotations).
 * Those two are optional and come as a pair — most flag lines never throw
 * them, and an unused name would only clutter the list.
 */

import { TossSettings, tossCountsThatFit } from './announce';
import { catchPositionOf, isValidCall } from './calls';
import { PHRASE_LENGTH_OPTIONS } from './editSettings';

/** The latest a rotation can be caught: the end of the longest phrase offered (32). */
export const MAX_ROTATION_CALL = Math.max(...PHRASE_LENGTH_OPTIONS);

/** The four names every map has. */
export const ROTATIONS = ['single', 'double', 'triple', 'quad'] as const;
export type CoreRotation = (typeof ROTATIONS)[number];

/** Optional rifle/sabre names, after the quad. A map has both or neither. */
export const EXTRA_ROTATIONS = ['fives', 'sixes'] as const;
export type ExtraRotation = (typeof EXTRA_ROTATIONS)[number];

export type Rotation = CoreRotation | ExtraRotation;

/** Every name a map can hold, in order of air time. */
export const ALL_ROTATIONS: readonly Rotation[] = [...ROTATIONS, ...EXTRA_ROTATIONS];

/** The call (count) each rotation is caught on; fives/sixes only when turned on. */
export type RotationMap = Record<CoreRotation, number> & Partial<Record<ExtraRotation, number>>;

export const DEFAULT_ROTATION_MAP: RotationMap = { single: 2, double: 2.5, triple: 3, quad: 3.5 };

/** How calls are said and shown: as counts ("two and") or by rotation name ("double"). */
export type CallNaming = 'counts' | 'rotations';

export const CALL_NAMINGS: readonly CallNaming[] = ['counts', 'rotations'];
export const DEFAULT_CALL_NAMING: CallNaming = 'counts';

export function isCallNaming(value: unknown): value is CallNaming {
  return value === 'counts' || value === 'rotations';
}

export function callNamingLabel(naming: CallNaming): string {
  return naming === 'counts' ? 'Counts' : 'Rotations';
}

const ROTATION_LABELS: Record<Rotation, string> = {
  single: 'Single',
  double: 'Double',
  triple: 'Triple',
  quad: 'Quad',
  fives: 'Fives',
  sixes: 'Sixes',
};

/** The names this map holds, in order: the four, plus fives and sixes when on. */
export function rotationsIn(map: RotationMap): Rotation[] {
  return hasExtraRotations(map) ? [...ALL_ROTATIONS] : [...ROTATIONS];
}

/** True when the map names fives and sixes too. */
export function hasExtraRotations(map: RotationMap): boolean {
  return map.fives !== undefined && map.sixes !== undefined;
}

/** "Single", "Double", ..., "Fives", "Sixes" */
export function rotationLabel(rotation: Rotation): string {
  return ROTATION_LABELS[rotation];
}

/**
 * Every call a rotation can be mapped to, in order: 1 (the pop toss), then
 * 2, 2 and, 3, ... up to the longest phrase offered. "1 and" is left out because
 * it's caught at the same moment as the pop toss.
 */
export const ROTATION_CALL_CHOICES: readonly number[] = (() => {
  const calls = [1];
  for (let n = 2; n <= MAX_ROTATION_CALL; n += 0.5) calls.push(n);
  return calls;
})();

/** The rotation mapped to this call, or null (spoken as a count). */
export function rotationForCall(call: number, map: RotationMap): Rotation | null {
  for (const rotation of rotationsIn(map)) if (map[rotation] === call) return rotation;
  return null;
}

/**
 * True when every rotation is on an offered call and each one is caught
 * strictly later than the one before (more turns need more air time).
 * Fives and sixes are optional, but come together.
 */
export function isValidRotationMap(map: unknown): map is RotationMap {
  if (typeof map !== 'object' || map === null) return false;
  const record = map as Record<string, unknown>;
  const extras = EXTRA_ROTATIONS.filter((r) => record[r] !== undefined);
  if (extras.length !== 0 && extras.length !== EXTRA_ROTATIONS.length) return false;
  const names = extras.length === 0 ? ROTATIONS : ALL_ROTATIONS;
  const values = names.map((r) => record[r]);
  if (!values.every((v) => typeof v === 'number' && ROTATION_CALL_CHOICES.includes(v))) {
    return false;
  }
  const calls = values as number[];
  return calls.every((call, i) => i === 0 || catchPositionOf(call) > catchPositionOf(calls[i - 1]));
}

/** True when both maps put every rotation on the same call. */
export function sameRotationMap(a: RotationMap, b: RotationMap): boolean {
  return ALL_ROTATIONS.every((r) => a[r] === b[r]);
}

/** A stored map, or the default when it's missing or invalid. Never throws. */
export function parseStoredRotationMap(raw: unknown): RotationMap {
  if (!isValidRotationMap(raw)) return { ...DEFAULT_ROTATION_MAP };
  const map: RotationMap = {
    single: raw.single,
    double: raw.double,
    triple: raw.triple,
    quad: raw.quad,
  };
  if (hasExtraRotations(raw)) {
    map.fives = raw.fives;
    map.sixes = raw.sixes;
  }
  return map;
}

/**
 * Turn fives and sixes on or off. On, they start on the next two calls after
 * the quad (the performer then moves them); unchanged when the quad leaves no
 * room for two more. Off, they're removed.
 */
export function withExtraRotations(map: RotationMap, on: boolean): RotationMap {
  if (!on) {
    const { fives: _fives, sixes: _sixes, ...core } = map;
    return core;
  }
  if (hasExtraRotations(map)) return map;
  const quad = ROTATION_CALL_CHOICES.indexOf(map.quad);
  const fives = ROTATION_CALL_CHOICES[quad + 1];
  const sixes = ROTATION_CALL_CHOICES[quad + 2];
  if (fives === undefined || sixes === undefined) return map;
  return { ...map, fives, sixes };
}

/** True when there's room after the quad to turn fives and sixes on. */
export function canAddExtraRotations(map: RotationMap): boolean {
  return hasExtraRotations(withExtraRotations(map, true));
}

/**
 * The range of `ROTATION_CALL_CHOICES` indexes a rotation can move within:
 * after the rotation before it and before the one after it.
 */
export function rotationChoiceLimits(
  map: RotationMap,
  rotation: Rotation,
): { min: number; max: number } {
  const names = rotationsIn(map);
  const i = names.indexOf(rotation);
  const callOf = (r: Rotation) => ROTATION_CALL_CHOICES.indexOf(map[r] as number);
  const before = i > 0 ? callOf(names[i - 1]) : -1;
  const after = i < names.length - 1 ? callOf(names[i + 1]) : ROTATION_CALL_CHOICES.length;
  return { min: before + 1, max: after - 1 };
}

/** Index of the rotation's call in `ROTATION_CALL_CHOICES`. */
export function rotationChoiceIndex(map: RotationMap, rotation: Rotation): number {
  const call = map[rotation];
  return call === undefined ? -1 : ROTATION_CALL_CHOICES.indexOf(call);
}

/**
 * Map a rotation to the call at `index` of `ROTATION_CALL_CHOICES`, clamped
 * so the rotations stay in order (a double can't be caught before a single).
 */
export function withRotationChoice(
  map: RotationMap,
  rotation: Rotation,
  index: number,
): RotationMap {
  if (map[rotation] === undefined) return map;
  const { min, max } = rotationChoiceLimits(map, rotation);
  const clamped = Math.min(max, Math.max(min, Math.round(index)));
  const call = ROTATION_CALL_CHOICES[clamped];
  if (call === undefined || !isValidCall(call)) return map;
  return { ...map, [rotation]: call };
}

/** The mapped calls that fit the phrase, in order (for "Use these calls"). */
export function rotationCalls(map: RotationMap, phraseLength: number): number[] {
  const named = rotationsIn(map).map((r) => map[r] as number);
  if (!named.some((call) => catchPositionOf(call) <= phraseLength)) return [];
  return tossCountsThatFit(named, phraseLength);
}

/** Practice only the named calls; unchanged when none of them fits the phrase. */
export function withRotationCalls(settings: TossSettings, map: RotationMap): TossSettings {
  const calls = rotationCalls(map, settings.phraseLength);
  if (calls.length === 0) return settings;
  return { ...settings, allowedTossCounts: calls };
}

/** True when the calls are exactly the named ones that fit. */
export function usesRotationCalls(settings: TossSettings, map: RotationMap): boolean {
  const want = rotationCalls(map, settings.phraseLength);
  const have = [...new Set(settings.allowedTossCounts)].sort((a, b) => a - b);
  return want.length === have.length && want.every((n, i) => n === have[i]);
}

/**
 * The note under the rotation map: which picked calls have no name (and are
 * still said as counts), or null when every call has one.
 */
export function unnamedCallsNote(
  settings: TossSettings,
  map: RotationMap,
  label: (call: number) => string,
): string | null {
  const unnamed = [...settings.allowedTossCounts]
    .sort((a, b) => a - b)
    .filter((call) => rotationForCall(call, map) === null);
  if (unnamed.length === 0) return null;
  const list = unnamed.map(label).join(', ');
  const verb = unnamed.length === 1 ? 'has no name and is' : 'have no name and are';
  return `${list} ${verb} still called as ${unnamed.length === 1 ? 'a count' : 'counts'}.`;
}

/** The count word a rotation name can be mistaken for when spoken: "fives" ~ "five". */
const SOUNDS_LIKE_COUNT: Record<ExtraRotation, number> = { fives: 5, sixes: 6 };

/**
 * A warning when "fives" or "sixes" is in the map and a picked call is still
 * spoken as the count it sounds like ("five", "five and"), or null. Mid-toss,
 * "fives" caught on 4 and "five" caught on 5 are easy to mix up.
 */
export function soundsLikeCountNote(
  settings: TossSettings,
  map: RotationMap,
  label: (call: number) => string,
): string | null {
  if (!hasExtraRotations(map)) return null;
  const clashes: string[] = [];
  for (const rotation of EXTRA_ROTATIONS) {
    const count = SOUNDS_LIKE_COUNT[rotation];
    const calls = [...new Set(settings.allowedTossCounts)]
      .sort((a, b) => a - b)
      .filter((call) => Math.floor(call) === count && rotationForCall(call, map) === null);
    if (calls.length === 0) continue;
    const said = calls.map((c) => `"${label(c)}"`).join(' and ');
    clashes.push(`"${rotationLabel(rotation)}" sounds like ${said}`);
  }
  if (clashes.length === 0) return null;
  return `${clashes.join('; ')}. Name those calls or leave them out to keep the calls apart.`;
}
