import { effectiveSetCount } from '../setRounds';
import {
  DEFAULT_TEMPO_BUILD,
  TEMPO_BUILD_OPTIONS,
  effectiveTempoBuild,
  parseStoredTempoBuild,
  roundTempos,
  setTempo,
  tempoBuildAccessibilityLabel,
  tempoBuildLabel,
  tempoBuildNote,
} from '../tempoBuild';
import { MIN_BPM } from '../timing';

describe('building up to tempo', () => {
  it('offers off, +3, +5 and +10, and parses what was saved', () => {
    expect(TEMPO_BUILD_OPTIONS).toEqual([0, 3, 5, 10]);
    expect(DEFAULT_TEMPO_BUILD).toBe(0);
    for (const n of TEMPO_BUILD_OPTIONS) expect(parseStoredTempoBuild(n)).toBe(n);
    for (const bad of [undefined, null, '5', 4, -5, 2.5, NaN, {}]) {
      expect(parseStoredTempoBuild(bad)).toBe(0);
    }
  });

  it('labels the chips', () => {
    expect(TEMPO_BUILD_OPTIONS.map(tempoBuildLabel)).toEqual(['Off', '+3', '+5', '+10']);
    expect(tempoBuildAccessibilityLabel(0)).toBe('Off, every set at the same tempo');
    expect(tempoBuildAccessibilityLabel(5)).toBe(
      '5 BPM faster each set, the last set at your tempo',
    );
  });

  it('only builds up in a round', () => {
    expect(effectiveTempoBuild(5, effectiveSetCount(4, 20, 60))).toBe(5);
    expect(effectiveTempoBuild(5, effectiveSetCount(4, 20, 0))).toBe(0);
    expect(effectiveTempoBuild(5, effectiveSetCount(0, 20, 60))).toBe(0);
    expect(effectiveTempoBuild(0, 4)).toBe(0);
  });

  it('ends the round on the saved tempo', () => {
    expect(roundTempos(155, 5, 4)).toEqual([140, 145, 150, 155]);
    expect(roundTempos(120, 10, 2)).toEqual([110, 120]);
    expect(roundTempos(155, 0, 3)).toEqual([155, 155, 155]);
    expect(roundTempos(155, 5, 0)).toEqual([]);
    expect(setTempo(155, 5, 2, 4)).toBe(145);
    expect(setTempo(155, 5, 4, 4)).toBe(155);
  });

  it('treats a set number outside the round as its first or last set', () => {
    expect(setTempo(155, 5, 0, 4)).toBe(140);
    expect(setTempo(155, 5, 9, 4)).toBe(155);
    // Without a round, or without a step, every set is at the saved tempo.
    expect(setTempo(155, 5, 1, 0)).toBe(155);
    expect(setTempo(155, 0, 1, 4)).toBe(155);
  });

  it('never goes below the slowest tempo the metronome plays', () => {
    expect(roundTempos(MIN_BPM + 12, 10, 3)).toEqual([MIN_BPM, MIN_BPM + 2, MIN_BPM + 12]);
  });

  it('says which tempo each set plays at', () => {
    expect(tempoBuildNote(5, 155, 4)).toBe(
      'Sets at 140, 145, 150 and 155 BPM: the last set is at your tempo.',
    );
    expect(tempoBuildNote(10, 120, 2)).toBe(
      'Sets at 110 and 120 BPM: the last set is at your tempo.',
    );
    expect(tempoBuildNote(0, 155, 4)).toBe('Every set at 155 BPM.');
    expect(tempoBuildNote(5, 155, 0)).toBe(
      'Pick a number of sets to build up to your tempo over a round.',
    );
    expect(tempoBuildNote(10, MIN_BPM + 12, 3)).toBe(
      `Sets at ${MIN_BPM}, ${MIN_BPM + 2} and ${MIN_BPM + 12} BPM (never slower than ${MIN_BPM} BPM): ` +
        'the last set is at your tempo.',
    );
  });
});
