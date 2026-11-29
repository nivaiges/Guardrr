import { TossSettings } from '../announce';
import { callLabel } from '../calls';
import { speechTextForCall, rotationNameForCall } from '../practice';
import {
  ALL_ROTATIONS,
  DEFAULT_ROTATION_MAP,
  ROTATION_CALL_CHOICES,
  RotationMap,
  canAddExtraRotations,
  hasExtraRotations,
  isValidRotationMap,
  parseStoredRotationMap,
  rotationCalls,
  rotationChoiceIndex,
  rotationChoiceLimits,
  rotationForCall,
  rotationLabel,
  rotationsIn,
  sameRotationMap,
  soundsLikeCountNote,
  unnamedCallsNote,
  withExtraRotations,
  withRotationCalls,
  withRotationChoice,
} from '../rotations';

const quads: TossSettings = {
  phraseLength: 16,
  leadCounts: 4,
  allowedTossCounts: [3, 3.5, 4, 4.5, 5],
  allowRepeats: true,
};

const RIFLE: RotationMap = { ...DEFAULT_ROTATION_MAP, fives: 4, sixes: 4.5 };

describe('fives and sixes (rifle / sabre)', () => {
  it('are off by default and come after the quad', () => {
    expect(hasExtraRotations(DEFAULT_ROTATION_MAP)).toBe(false);
    expect(rotationsIn(DEFAULT_ROTATION_MAP)).toEqual(['single', 'double', 'triple', 'quad']);
    expect(rotationsIn(RIFLE)).toEqual([...ALL_ROTATIONS]);
    expect(ALL_ROTATIONS.map(rotationLabel)).toEqual([
      'Single',
      'Double',
      'Triple',
      'Quad',
      'Fives',
      'Sixes',
    ]);
  });

  it('turn on at the next two calls after the quad, and off again', () => {
    expect(withExtraRotations(DEFAULT_ROTATION_MAP, true)).toEqual(RIFLE);
    expect(withExtraRotations(RIFLE, false)).toEqual(DEFAULT_ROTATION_MAP);
    expect(withExtraRotations(RIFLE, true)).toBe(RIFLE);
    expect(DEFAULT_ROTATION_MAP).not.toHaveProperty('fives');
  });

  it("can't turn on when the quad leaves no room for two more", () => {
    const late: RotationMap = { single: 29, double: 30, triple: 31, quad: 31.5 };
    expect(canAddExtraRotations(late)).toBe(false);
    expect(withExtraRotations(late, true)).toBe(late);
    expect(canAddExtraRotations(DEFAULT_ROTATION_MAP)).toBe(true);
  });

  it('name their calls, which are said by name', () => {
    expect(rotationForCall(4, RIFLE)).toBe('fives');
    expect(rotationForCall(4.5, RIFLE)).toBe('sixes');
    expect(rotationForCall(4, DEFAULT_ROTATION_MAP)).toBeNull();
    const options = { callNaming: 'rotations' as const, rotationMap: RIFLE };
    expect(rotationNameForCall(4.5, options)).toBe('Sixes');
    expect(speechTextForCall(4, options)).toBe('fives');
  });

  it('must come as a pair, in order after the quad', () => {
    expect(isValidRotationMap(RIFLE)).toBe(true);
    expect(isValidRotationMap({ ...DEFAULT_ROTATION_MAP, fives: 4 })).toBe(false);
    expect(isValidRotationMap({ ...DEFAULT_ROTATION_MAP, sixes: 5 })).toBe(false);
    expect(isValidRotationMap({ ...DEFAULT_ROTATION_MAP, fives: 3.5, sixes: 4 })).toBe(false);
    expect(isValidRotationMap({ ...DEFAULT_ROTATION_MAP, fives: 5, sixes: 4.5 })).toBe(false);
    expect(isValidRotationMap({ ...DEFAULT_ROTATION_MAP, fives: '4', sixes: 5 })).toBe(false);
  });

  it('are read back from storage, and compared', () => {
    expect(parseStoredRotationMap({ ...RIFLE })).toEqual(RIFLE);
    expect(parseStoredRotationMap({ ...DEFAULT_ROTATION_MAP, fives: 4 })).toEqual(
      DEFAULT_ROTATION_MAP,
    );
    expect(sameRotationMap(RIFLE, { ...RIFLE })).toBe(true);
    expect(sameRotationMap(RIFLE, DEFAULT_ROTATION_MAP)).toBe(false);
    expect(sameRotationMap(RIFLE, { ...RIFLE, sixes: 5 })).toBe(false);
  });

  it('keep the quad and the sixes as neighbours when editing', () => {
    // The quad can no longer run to the end of the phrase: the fives are after it.
    expect(rotationChoiceLimits(RIFLE, 'quad').max).toBe(ROTATION_CALL_CHOICES.indexOf(3.5));
    expect(rotationChoiceLimits(RIFLE, 'fives')).toEqual({
      min: ROTATION_CALL_CHOICES.indexOf(4),
      max: ROTATION_CALL_CHOICES.indexOf(4),
    });
    expect(rotationChoiceLimits(RIFLE, 'sixes').max).toBe(ROTATION_CALL_CHOICES.length - 1);
    const sixesLater = withRotationChoice(RIFLE, 'sixes', rotationChoiceIndex(RIFLE, 'sixes') + 2);
    expect(sixesLater.sixes).toBe(5.5);
    // Editing a name the map doesn't hold changes nothing.
    expect(withRotationChoice(DEFAULT_ROTATION_MAP, 'fives', 10)).toBe(DEFAULT_ROTATION_MAP);
    expect(rotationChoiceIndex(DEFAULT_ROTATION_MAP, 'sixes')).toBe(-1);
  });

  it('join "Use these calls" and the unnamed-calls note', () => {
    expect(rotationCalls(RIFLE, 16)).toEqual([2, 2.5, 3, 3.5, 4, 4.5]);
    expect(withRotationCalls(quads, RIFLE).allowedTossCounts).toEqual([2, 2.5, 3, 3.5, 4, 4.5]);
    expect(unnamedCallsNote(quads, RIFLE, callLabel)).toBe(
      '5 has no name and is still called as a count.',
    );
  });

  describe('sounds-alike warning', () => {
    it('warns when "fives" and a spoken "five" are both in play', () => {
      expect(soundsLikeCountNote(quads, RIFLE, callLabel)).toBe(
        '"Fives" sounds like "5". Name those calls or leave them out to keep the calls apart.',
      );
      const both = { ...quads, allowedTossCounts: [3, 5, 5.5, 6] };
      expect(soundsLikeCountNote(both, RIFLE, callLabel)).toBe(
        '"Fives" sounds like "5" and "5 and"; "Sixes" sounds like "6". ' +
          'Name those calls or leave them out to keep the calls apart.',
      );
    });

    it('stays quiet without fives/sixes, or when the count is named', () => {
      expect(soundsLikeCountNote(quads, DEFAULT_ROTATION_MAP, callLabel)).toBeNull();
      const named: RotationMap = { ...RIFLE, fives: 5, sixes: 6 };
      const calls = { ...quads, allowedTossCounts: [3, 5, 6] };
      expect(soundsLikeCountNote(calls, named, callLabel)).toBeNull();
      expect(soundsLikeCountNote(withRotationCalls(quads, RIFLE), RIFLE, callLabel)).toBeNull();
    });
  });
});
